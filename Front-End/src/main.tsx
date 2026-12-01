import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import './index.css';

import NonTokenProtectedRoute from "./Missc/NonTokenProtectedRoute";
import RoleProtectedRoute from './Missc/RoleProtectedRoute'; 
import NotFound from "./Missc/NotFound";

import Sign from "./Sign/Sign";
import ForgotPassword from "./Sign/ForgotPassword";
import VerifyEmail from './Sign/VerifyEmail';
import FirebaseAction from './Sign/FirebaseAction';

import Dashboard from "./Main/Seeker/Dashboard";
import Profile from "./Main/Seeker/Profile";
import CVManage from "./Main/Seeker/CVManage";
import BrowseJobs from "./Main/Seeker/BrowseJobs";
import ApplyJob from "./Main/Seeker/ApplyJob";
import JobDetails from "./Main/Seeker/JobDetails";
import AssessmentLauncher from "./Main/Seeker/AssessmentLauncher";
import Assessment from "./Main/Seeker/Assessment";


import JobPosterDashboard from "./Main/Poster/PosterDashboard";
import PosterProfile from "./Main/Poster/PosterProfile";
import CreateJob from "./Main/Poster/CreateJob";
import ManageJobs from "./Main/Poster/ManageJobs";
import CodingQuestionLibrary from "./Main/Poster/CodingQuestionLibrary";
import CreateCodingQuestion from "./Main/Poster/CreateCodingQuestion";
import CodingQuestionDetails from "./Main/Poster/CodingQuestionDetails";
import ViewApplicants from "./Main/Poster/ViewApplicants";
import Stage1Applicants from "./Main/Poster/Stage1Applicants";
import Stage2Applicants from "./Main/Poster/Stage2Applicants";

import BlogsFeed from "./Blogs/BlogsFeed";


ReactDOM.createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>

      <Route 
        path="/" 
        element={
          <NonTokenProtectedRoute>
            <Sign />
          </NonTokenProtectedRoute>
        } 
      />
      <Route 
        path="/verifyEmail" 
        element={
          <NonTokenProtectedRoute>
            <VerifyEmail />
          </NonTokenProtectedRoute>
        } 
      />
      <Route 
        path="/forgotpassword" 
        element={
          <NonTokenProtectedRoute>
            <ForgotPassword />
          </NonTokenProtectedRoute>
        } 
      />

      <Route
        path="/firebaseaction"
        element={
          <NonTokenProtectedRoute>
            <FirebaseAction />
          </NonTokenProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <RoleProtectedRoute allowedRole="seeker">
            <Dashboard />
          </RoleProtectedRoute>
        }
      />
      <Route 
        path="/profile" 
        element={
          <RoleProtectedRoute allowedRole="seeker">
            <Profile />
          </RoleProtectedRoute>
        } 
      />

      <Route 
        path="/cv-manage"
        element={
          <RoleProtectedRoute allowedRole="seeker">
            <CVManage />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/jobs"
        element={
          <RoleProtectedRoute allowedRole="seeker">
            <BrowseJobs />
          </RoleProtectedRoute>
        }
      />

      <Route path="/jobs/:id" element={
        <RoleProtectedRoute allowedRole="seeker">
          <JobDetails />
        </RoleProtectedRoute>} />

      
      <Route path="/apply/:id" element={
        <RoleProtectedRoute allowedRole="seeker">
        <ApplyJob />
      </RoleProtectedRoute>} />

      <Route path="/blogs" element={
        <RoleProtectedRoute allowedRole="seeker">
          <BlogsFeed />
        </RoleProtectedRoute>} />

        <Route 
          path="/assessment-launcher"
          element={
            <RoleProtectedRoute allowedRole="seeker">
              <AssessmentLauncher />
            </RoleProtectedRoute>
          }
        />

        <Route path="/assessment" element={
          <RoleProtectedRoute allowedRole="seeker">
            <Assessment />
          </RoleProtectedRoute>
        } />


      <Route 
        path="/posterblogs" 
        element={
          <RoleProtectedRoute allowedRole="poster"> 
            <BlogsFeed />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/posterdashboard"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <JobPosterDashboard />
          </RoleProtectedRoute>
        }
      />
      <Route 
        path="/posterprofile" 
        element={
          <RoleProtectedRoute allowedRole="poster">
            <PosterProfile />
          </RoleProtectedRoute>
        } 
      />
      <Route
        path="/create-job"
        element={
          <RoleProtectedRoute allowedRole="poster"> 
            <CreateJob />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/manage-jobs"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <ManageJobs />
          </RoleProtectedRoute>
        }
      />

      <Route 
        path="/coding-library"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <CodingQuestionLibrary />
          </RoleProtectedRoute>
        }
      />
      
      <Route 
        path="/create-question"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <CreateCodingQuestion />
          </RoleProtectedRoute>
        }
      />

      <Route 
      path="/questions/:questionId"
      element={
        <RoleProtectedRoute allowedRole="poster">
          <CodingQuestionDetails />
        </RoleProtectedRoute>
      }
      />


      <Route 
        path="/view-applicants"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <ViewApplicants />
          </RoleProtectedRoute>
        }
      />

      <Route 
        path="/jobs/:jobId/stage-1"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <Stage1Applicants />
          </RoleProtectedRoute>
        }
      />

            <Route 
        path="/jobs/:jobId/stage-2"
        element={
          <RoleProtectedRoute allowedRole="poster">
            <Stage2Applicants />
          </RoleProtectedRoute>
        }
      />

      <Route path="*" element={<NotFound />} />

    </Routes>
  </BrowserRouter>
);