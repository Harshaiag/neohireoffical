"""
cvscorer.py

This module was developed with the assistance of Google Gemini (generative AI)
and adapted from the model card of shashu2325/resume-job-matcher-lora (MIT Licence),
in accordance with CO3201 guidelines. The scaffold was reviewed, debugged, and
iteratively refined by the author, including:
- Initial code template adapted from the Hugging Face model card for loading the LoRA adapter
- Suggestion for masked mean pooling as the sentence embedding strategy
- The hybrid scoring formula (0.80 * semantic + 0.20 * lexical),
  and integration with the lexical extractor were designed and implemented by the author

References:
- LoRA adapter: shashu2325/resume-job-matcher-lora (https://huggingface.co/shashu2325/resume-job-matcher-lora), MIT Licence
- Base model: BAAI/bge-large-en-v1.5 (https://huggingface.co/BAAI/bge-large-en-v1.5)
- Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models", ICLR 2022
"""

import torch
import torch.nn.functional as F
from transformers import AutoModel, AutoTokenizer
from peft import PeftModel, LoraConfig
import re
import json
import inspect
from huggingface_hub import hf_hub_download


match_model = None
match_tokenizer = None

def load_scoring_models():
    # Globalising the model and tokenizer to avoid re-loading on every request.
    global match_model, match_tokenizer
    
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Loading BGE-Large & LoRA Semantic Matcher on: {device.type.upper()}...")
    base_model_name = "BAAI/bge-large-en-v1.5"
    match_tokenizer = AutoTokenizer.from_pretrained(base_model_name)
    base_model = AutoModel.from_pretrained(base_model_name)

    model_id = "shashu2325/resume-job-matcher-lora"
    
    # The adapter_config.json from the Hugging Face Hub may contain extra keys that are not compatible with the current PEFT version. So we sanitize it before loading to prevent silent failures or degraded embeddings. This is a known issue with evolving PEFT versions and community-shared adapters. The sanitizer will auto-remove any incompatible keys and log them for transparency, but it's recommended to verify the removed keys are non-essential to the adapter's performance.
    config_path = hf_hub_download(repo_id=model_id, filename="adapter_config.json")
    

    with open(config_path, "r") as f:
        config_data = json.load(f)
    
    valid_keys = set(inspect.signature(LoraConfig.__init__).parameters.keys())
    
    clean_config_data = {k: v for k, v in config_data.items() if k in valid_keys}
    
    removed_keys = set(config_data.keys()) - set(clean_config_data.keys())
    if removed_keys:
        print(f"Sanitizer: Auto-removed incompatible keys: {removed_keys}")
        print("WARNING: Verify removed keys are non-essential to avoid silent embedding degradation.")

    sanitized_config = LoraConfig(**clean_config_data)
    
    match_model = PeftModel.from_pretrained(base_model, model_id, config=sanitized_config)
    match_model.to(device)
    match_model.eval()
    
def get_document_embedding(text, is_job=False):
    """
    Handles texts longer than 512 tokens using overlapping chunks (stride=50).
    Applies strict masked mean pooling to mathematically eliminate padding tokens,
    averaging the chunks into a single robust document vector.
    """

    device = next(match_model.parameters()).device
    
    if is_job:
        instruction = "Represent this sentence for searching relevant passages: "
        anchor = "Job Description: "
        text = instruction + anchor + text
        
    tokens = match_tokenizer(
        text, 
        return_tensors="pt", 
        max_length=512, 
        truncation=True, 
        stride=50, 
        return_overflowing_tokens=True, 
        padding=True
    ).to(device)
    
    input_ids = tokens['input_ids']
    attention_mask = tokens['attention_mask']
    
    with torch.no_grad():
        outputs = match_model(input_ids=input_ids, attention_mask=attention_mask)
        
    # Masked Mean Pooling to exclude zero embeddings from padding tokens
    input_mask_expanded = attention_mask.unsqueeze(-1).expand(outputs.last_hidden_state.size()).float()
    sum_embeddings = torch.sum(outputs.last_hidden_state * input_mask_expanded, 1)
    sum_mask = torch.clamp(input_mask_expanded.sum(1), min=1e-9)
    chunk_embeddings = sum_embeddings / sum_mask
    
    # Calculate the mean of chunk embeddings to get a single document vector
    doc_embedding = chunk_embeddings.mean(dim=0, keepdim=True)
    return F.normalize(doc_embedding, p=2, dim=1)

def calculate_match_score(job_text, resume_text, resume_skills, jd_skills):

    # Hybrid CV Scoring using Dense Semantic Matching + Sparse Lexical Skill Coverage.

    if not match_model or not match_tokenizer:
        raise RuntimeError("Scoring models are not loaded into memory!")

    # Boosting the resume text with a "Core Technical Identity" prefix that lists the extracted skills.
    skills_string = ", ".join([s['skill'] for s in resume_skills])
    boosted_resume_text = f"Core Technical Identity: {skills_string}. \n\n {resume_text}"
    
    resume_emb = get_document_embedding(boosted_resume_text, is_job=False)
    job_emb = get_document_embedding(job_text, is_job=True)
    
    raw_cosine_similarity = F.cosine_similarity(resume_emb, job_emb).item()
    
    # The raw cosine similarity from the BGE model typically falls within an empirical range based on observed data from the Calibration Set in the ModelEvaluation.ipynb in ModelEvaluation folder.
    empirical_floor   = -0.2104
    empirical_ceiling = 0.8063
    
    mapped_score = ((raw_cosine_similarity - empirical_floor) / (empirical_ceiling - empirical_floor)) * 100
    semantic_score = max(0, min(mapped_score, 100))
        
    resume_text_lower = resume_text.lower()
    
    # Find the set of unique, cleaned skill names extracted from the resume for exact matching against JD requirements.
    candidate_extracted_skills = {str(s['skill']).strip().lower() for s in resume_skills}
    
    matched_skills_list = []
    missing_skills_list = []
    
    for required_skill in jd_skills:
        skill_name_clean = str(required_skill).strip()
        skill_name_lower = skill_name_clean.lower()
        
        if skill_name_lower in candidate_extracted_skills:
            matched_skills_list.append(required_skill)
            continue
            
        # Regex patterns below suggested by Google Gemini to handle edge cases:
        # short skills (R, Go) need strict word boundaries; symbol skills (C#, C++) cannot use \b
        if len(skill_name_clean) <= 2 and not any(c in skill_name_clean for c in ['#', '+', '.']):
            pattern = r'\b' + re.escape(skill_name_clean) + r'\b'  # Gemini-suggested: whole-word boundary for short skill names
            if re.search(pattern, resume_text):
                matched_skills_list.append(required_skill)
            else:
                missing_skills_list.append(required_skill)
        else:
            # Gemini-suggested: lookbehind/lookahead boundary safe for symbol skills like C# and C++
            pattern = r'(?<![a-z0-9])' + re.escape(skill_name_lower) + r'(?![a-z0-9])'
            if re.search(pattern, resume_text_lower):
                matched_skills_list.append(required_skill)
            else:
                missing_skills_list.append(required_skill)
            
    total_required = len(jd_skills)
    if total_required > 0:
        lexical_score = (len(matched_skills_list) / total_required) * 100
        alpha = 0.80 # Standard 80/20 split
    else:
        lexical_score = 0.0 
        alpha = 1.00 # Shift to 100% Semantic if no keywords exist
        
    # Hybrid Score for final alignment decision
    hybrid_score = (alpha * semantic_score) + ((1 - alpha) * lexical_score)
        
    return {
        "hybrid_score": round(hybrid_score, 2),
        "semantic_score": round(semantic_score, 2),
        "lexical_purity": round(lexical_score, 2),
        "raw_cosine": round(raw_cosine_similarity, 4),
        "matched_skills": matched_skills_list,
        "missing_skills": missing_skills_list
    }