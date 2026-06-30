<div align="center">
  <img src="public/logo.png" alt="Spotlight Logo" width="150"/>
  <h1>Spotlight - Civic Intelligence</h1>
  <p><strong>Transforming passive residents into accountable Community Heroes through AI.</strong></p>
  <p><i>A Vibe2Ship Hackathon Project</i></p>

  <a href="https://spotlight-vibe2ship-4feb1.web.app" target="_blank">
    <img src="https://img.shields.io/badge/Live_Demo-View_Project-blue?style=for-the-badge&logo=firebase" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Google_Gemini-Powered-orange?style=for-the-badge&logo=google" alt="Gemini Powered" />
  <img src="https://img.shields.io/badge/Firebase-Backend-yellow?style=for-the-badge&logo=firebase" alt="Firebase Backend" />
  <img src="https://img.shields.io/badge/React_19-Frontend-61DAFB?style=for-the-badge&logo=react" alt="React 19" />
</div>

<br />

## 🌟 The Problem & Our Solution
Cities face massive infrastructure challenges (potholes, damaged utilities), but the traditional reporting process is flawed. It requires immense human capital to filter out fake images, assign severities, and merge duplicate reports of the same pothole from 50 different citizens.

**Spotlight** fixes this. By utilizing Google Gemini 2.5 Flash, Spotlight acts as an automated, hyperlocal problem-solving platform. It automatically extracts frames from user videos/photos, analyzes the imagery to detect if it's a valid civic issue, and intelligently prevents duplicate reports using spatial AI clustering. 

---

## 🧠 Agentic Depth (How we use Gemini)
Spotlight is not a standard CRUD application with a chat widget bolted on. Gemini is deeply embedded into the core application workflow:
1. **Multimodal Issue Triage:** Gemini analyzes user-uploaded photos or video frames to verify civic validity, extract a description, and assign both a `Category` and `Severity`.
2. **Spatial Duplicate Detection:** Gemini spatially cross-references the user's new image against all active issues within a 500m radius to detect and block exact-location duplicate spam.
3. **AI Urban Planner:** A macro-analytical engine that feeds local civic data into Gemini to dynamically generate detailed, downloadable **Predictive Impact Analysis PDF Reports** for city planners.
4. **Neighborhood AI Assistant:** A floating, context-aware chatbot that cross-references the user's real-time GPS coordinates with the live Firebase database to answer questions about nearby infrastructure.

---

## 🛠️ Architecture & Tech Stack
Spotlight is built for performance, security, and a cinematic user experience.

- **Frontend:** React 19, TypeScript, Vite
- **Styling:** TailwindCSS v4 (OKLCH Theming), Framer Motion (Premium Splash Screens & micro-interactions), Lucide React
- **Mapping:** Leaflet.js
- **Backend & Cloud:** Firebase Auth, Firestore (Real-time NoSQL), Firebase Storage
- **AI Brain:** Google Gemini API (`@google/genai`)
- **Hosting:** Firebase Hosting

### 🔒 Security & Stability
- **Locked-Down DB:** Firestore rules are strictly written to prevent mass-deletion or unauthorized edits (No `allow read, write: if true;` loopholes).
- **Error Boundaries:** The React app is fully wrapped in Error Boundaries to gracefully catch API quota failures or JS crashes without throwing a white screen.
- **Privacy Fallbacks:** If a user denies GPS location, the app automatically fails over to an IP-based location fetch to keep the app functional.

---

## 🚀 Installation & Local Setup
Want to run Spotlight on your local machine? It's incredibly easy!

### 1. Clone the repository
```bash
git clone https://github.com/your-username/spotlight.git
cd spotlight
```

### 2. Install dependencies
```bash
npm install
```

### 3. Setup Environment Variables
Create a `.env.local` file in the root directory and add your Firebase and Gemini credentials:
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-auth-domain"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-storage-bucket"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"

VITE_GEMINI_API_KEY="your-gemini-api-key"
```

### 4. Run the Development Server
```bash
npm run dev
```
Navigate to `http://localhost:5173` to experience Spotlight!
