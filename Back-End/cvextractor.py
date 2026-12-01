"""
cvextractor.py

This module was developed with the assistance of Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-generated suggestions were reviewed,
debugged, and iteratively refined by the author, including:
- Suggesting the SkillNer package for named entity recognition of skill mentions
- Suggesting YOLOX-based layout analysis for structured PDF parsing
- Suggesting the regex pattern for cleaning parenthetical suffixes from candidate names:
      re.sub(r'\s*\(.*?\)', '', raw_name).strip()
- Recommending compatible Python package versions in requirements.txt
- Skill taxonomy data sourced from the O*NET database (Technology Skills file):
      U.S. Department of Labor, O*NET Resource Center. Technology Skills.
      https://www.onetcenter.org/database.html#all-files (accessed 2026)
"""

import io
import re
import pandas as pd
import spacy
from spacy.matcher import PhraseMatcher
from skillNer.general_params import SKILL_DB
from skillNer.skill_extractor_class import SkillExtractor
from rapidfuzz import process, fuzz
from unstructured.partition.pdf import partition_pdf
import tempfile
import os

nlp = None
skill_extractor = None
onet_database = None
onet_keys_list = []
global_fuzzy_cache = {}

def load_ai_models():
    global nlp, skill_extractor, onet_database, onet_keys_list
    
    is_using_gpu = spacy.prefer_gpu()
    device_name = "GPU (CUDA)" if is_using_gpu else "CPU"
    print(f"Loading spaCy and O*NET models on: {device_name}...") 
    nlp = spacy.load("en_core_web_lg")
    skill_extractor = SkillExtractor(nlp, SKILL_DB, PhraseMatcher)

    # O*NET skills is from this dataset: https://www.onetcenter.org/dictionary/30.2/excel/technology_skills.html, which we have converted to a CSV and placed in assets/Technology Skills.csv
    onet_database = load_onet_skills("assets/Technology Skills.csv")
    onet_keys_list = list(onet_database.keys())

    print("Pre-loading unstructured layout models (YOLOX)...")
    try:
        from unstructured_inference.models.base import get_model
        get_model("yolox") 
        print("Layout models loaded successfully!")
    except Exception as e:
        print(f"Note: Could not pre-load layout model. It will load on first request. {e}")

        
def get_text_from_pdf_bytes(pdf_bytes):
    """
    Using unstructured's high-res layout parser to extract text from PDFs.
    """
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
            tmp.write(pdf_bytes)
            tmp_path = tmp.name

        elements = partition_pdf(
            filename=tmp_path,
            strategy="hi_res",
            infer_bounding_boxes=True,
            languages=["eng"]
        )
        
        extracted_blocks = []
        for element in elements:
            text = str(element).strip()
            if text:
                extracted_blocks.append(text)
                
        return " ".join(extracted_blocks)
        
    except Exception as e:
        print(f"Error reading PDF with unstructured layout parser: {e}")
        return None

    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


def clean_tech_name(raw_name):
    name = re.sub(r'\s*\(.*?\)', '', raw_name).strip()  # Gemini-suggested: strips parenthetical suffixes from candidate names
    return name.lower().strip()

def load_onet_skills(csv_path):
    df = pd.read_csv(csv_path)
    raw_skills = df['Example'].dropna().unique().tolist()
    onet_dict = {}
    for official_name in raw_skills:
        clean_name = clean_tech_name(str(official_name))
        onet_dict[clean_name] = str(official_name).strip()
    return onet_dict

def extract_hybrid_skills(text): 
    if not text: return []
    doc = nlp(text)
    sentences = [sent.text.strip() for sent in doc.sents if len(sent.text.strip()) > 1]
    
    technical_skills = []
    seen_skills = set()

    for sentence in sentences:
        try:
            annotations = skill_extractor.annotate(sentence)
        except Exception as e:
            print(f"Warning: SkillNer failed to parse sentence. Error: {e}")
            continue
            
        for match_type in ['full_matches', 'ngram_scored']:
            for match in annotations['results'].get(match_type, []):
                skill_id = match['skill_id']
                raw_name = SKILL_DB[skill_id]['skill_name']
                cv_text = match['doc_node_value'].strip()
                
                clean_name = clean_tech_name(raw_name)
                
                if len(clean_name) - len(cv_text) > 15:
                    continue
                
                if clean_name in global_fuzzy_cache:
                    match_result = global_fuzzy_cache[clean_name]
                else:
                    match_result = process.extractOne(
                        clean_name, onet_keys_list, scorer=fuzz.ratio, score_cutoff=85.0 
                    )
                    global_fuzzy_cache[clean_name] = match_result
                
                if match_result:
                    official_name = onet_database[match_result[0]]
                    if official_name not in seen_skills:
                        technical_skills.append({
                            'O*NET Official': official_name,
                            'SkillNer Found As': cv_text
                        })
                        seen_skills.add(official_name)
                        
    return technical_skills