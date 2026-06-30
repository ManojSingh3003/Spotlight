<div align="center">
  <img src="public/logo.png" alt="Spotlight Logo" width="120" style="border-radius: 20px; box-shadow: 0 10px 30px rgba(79,70,229,0.3); margin-bottom: 20px;"/>
  
  # Spotlight: Civic Intelligence 🔦

  **Transforming passive residents into accountable Community Heroes through Agentic AI.**
  
  <i>A Vibe2Ship Hackathon 2026 Project • Problem Statement: Community Hero</i>

  <br />

  <a href="https://spotlight-vibe2ship-4feb1.web.app" target="_blank">
    <img src="https://img.shields.io/badge/Live_Demo-View_Project-4F46E5?style=for-the-badge&logo=firebase&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Google_Gemini-Powered-FF6D00?style=for-the-badge&logo=google&logoColor=white" alt="Gemini Powered" />
  <img src="https://img.shields.io/badge/Firebase-Backend-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase Backend" />
  <img src="https://img.shields.io/badge/React_19-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
</div>

<br />

## 🌟 The Vision

> "Municipalities don't lack resources; they lack actionable, triaged data."

Traditional civic reporting is broken. Citizens report the same pothole 50 different times with unusable photos and vague descriptions, creating a massive administrative bottleneck for city officials. 

**Spotlight** fixes this. By heavily integrating **Google Gemini 2.5 Flash**, Spotlight acts as an autonomous, hyperlocal problem-solving platform. It automatically extracts frames from user videos/photos, analyzes the imagery to detect if it's a valid civic issue, and intelligently prevents duplicate reports using spatial AI clustering. 

---

## ✨ Features (What Spotlight Offers)
Beyond the AI capabilities, Spotlight provides a comprehensive suite of tools for community engagement:
* 🗺️ **Live Geospatial Mapping:** View all reported issues on an interactive, real-time map of your city.
* 🏆 **Gamified Leaderboard:** Earn points for reporting and verifying issues. Climb the ranks and unlock prestigious community titles like "Top Reporter" or "Rising Star".
* ✔️ **Community Verification:** Crowdsource problem validation through an upvoting ("Verify") system that syncs in real-time across all clients.
* 📄 **One-Click PDF Reports:** Generate clean, structured PDF summaries of city-wide issues for offline viewing or official submission.
* 🌓 **Dark Mode Native:** A stunning, fully responsive UI that looks beautiful on desktop and mobile, day or night.

---

## 🧠 Agentic Depth (The 4 Pillars of AI)
Spotlight is not a standard CRUD application with an LLM chat widget bolted on. Gemini is the autonomous "brain" operating across four mission-critical workflows:

| Feature | How Gemini Powers It |
| :--- | :--- |
| 📸 **Multimodal Triage** | Gemini Vision instantly verifies civic validity from photos/video frames, auto-generates descriptions, and assigns precise Categories & Severities. |
| 🛡️ **Spatial Anti-Spam** | Gemini cross-references new uploads against all active issues within a 500m radius to aggressively block exact-location duplicate spam. |
| 📊 **AI Urban Planner** | Feeds live regional civic data into Gemini to dynamically synthesize **Predictive Impact Analysis PDFs** for proactive city planning. |
| 💬 **Neighborhood AI** | A context-aware chatbot that merges the user's real-time GPS with the live database to answer questions about nearby infrastructure. |

---

## 🏗️ System Architecture

```mermaid
graph TD
    A[Citizen / User] -->|Uploads Image/Video| B[React 19 Frontend]
    B -->|Compresses Image| C[Gemini 2.5 Flash API]
    C -->|Validates & Categorizes| D[Firestore Database]
    C -->|Cross-references 500m Radius| D
    B -->|Real-time Upvotes| D
    D -->|Live Sync| E[Leaderboard & Dashboards]
    D -->|Aggregated Data| C
    C -->|Generates PDF| F[City Planner / Admin]
```

---

## 🛡️ Security, Stability, & UX Polish
We engineered Spotlight to look and perform like an enterprise-grade product, not a weekend prototype:
* **Cinematic UX:** Built with **TailwindCSS v4 (OKLCH)** and **Framer Motion**, featuring a premium animated Splash Screen and ultra-fluid micro-interactions.
* **Unbreakable Edge-Cases:** Fully wrapped in React Error Boundaries to gracefully catch API quota limits without crashing. Includes smart IP-based location fallbacks if users deny GPS permissions.
* **Locked-Down DB:** Firebase security rules are strictly written to prevent mass-deletion or unauthorized edits (No `allow read, write: if true;` loopholes).

---

## 🚀 Installation & Local Setup

Want to run Spotlight on your local machine? It takes less than 2 minutes!

### 1. Clone & Install
```bash
git clone https://github.com/ManojSingh3003/Spotlight.git
cd Spotlight
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the root directory and paste your Firebase and Gemini credentials:
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-auth-domain"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-storage-bucket"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"

VITE_GEMINI_API_KEY="your-gemini-api-key"
```

### 3. Launch Development Server
```bash
npm run dev
```
Navigate to `http://localhost:5173` to experience Spotlight!
