# Product Requirements Document (PRD)

## 1. App Name
Spotlight

## 2. One-Line App Idea
An AI-powered, hyperlocal civic platform that removes the friction of reporting community infrastructure issues by transforming user-uploaded photos into actionable, categorized, and geo-located tickets using generative AI.

## 3. Target Users
- The Everyday Citizen: Local residents who spot issues (potholes, water leaks, broken lights) but are too busy to fill out tedious municipal web forms.
- The Community Coordinator: Leaders of organized social service groups, student volunteer chapters (such as NSS), or local NGOs who need a prioritized, verified list of community issues to deploy their teams effectively.

## 4. Problem You Are Solving
Reporting local civic issues is currently a highly fragmented, manual, and unrewarding process. Existing productivity and reporting tools rely on passive, text-heavy forms that deter citizen engagement. Furthermore, once an issue is reported, there is a lack of transparency, making it difficult for local authorities or institutional volunteer groups to track, verify, and ultimately resolve the problem.

## 5. Main Features
- AI-Powered Multimodal Intake: Users upload an image; the Google Gemini API autonomously extracts the category, severity level, and generates a structured description.
- Real-Time Interactive Map: A dynamic, geo-located grid displaying all reported, verified, and resolved issues in the user's vicinity.
- Smart Deduplication (Clustering): AI background validation that groups similar reports from the same location to prevent ticket spam.
- Crowdsourced Verification: A Tinder-style or simple upvote mechanic where nearby citizens can verify an existing report to boost its priority.
- Gamified Impact Dashboard: A localized leaderboard awarding reputation points to citizens for reporting and to volunteer groups for resolving issues.

## 6. User Roles
- Citizen (Reporter/Verifier): Can authenticate, capture/upload photos, view the map, and verify existing pins.
- Community Coordinator (Resolver): Has elevated permissions to "claim" high-priority tickets, organize local drives, and mark issues as "Resolved" to update the public map.

## 7. User Stories
- As a Citizen, I want to simply snap a picture of a broken streetlight and have the app automatically figure out the details, so I don't have to spend five minutes typing a report on the sidewalk.
- As a Citizen, I want to see a map of my neighborhood, so I can check if someone has already reported the water leak on my street.
- As a Community Coordinator, I want to filter the dashboard by "High Severity" and "Verified" status, so I can efficiently direct my student volunteer batch to the most critical cleanup zones this weekend.
- As a Community Coordinator, I want to mark a clustered ticket as "Resolved", so the community instantly sees the impact of our group's work on the public map.

## 8. Success Metrics (For Hackathon Evaluation)
- Frictionless Intake: Time-to-report is under 15 seconds (measured from opening the camera to the pin dropping on the map).
- AI Accuracy: Gemini accurately categorizes the issue and assigns logical severity without human intervention in 95% of test cases.
- Platform Engagement: High ratio of "verifications" to "initial reports," demonstrating the crowdsourcing loop works.
- System Usability: Zero broken links or unhandled API errors during the judge's evaluation of the deployed app.

## 9. MVP Scope (What you MUST build by June 29)
- Google Firebase Authentication (Google Sign-In).
- Mobile-responsive React frontend with a simple camera/upload UI.
- Integration with Google AI Studio (Gemini) to parse the image into a rigid JSON format (Category, Severity, Description).
- Firebase Firestore database to store the JSON payloads and coordinate points.
- A map view (Google Maps API or Leaflet) rendering the database coordinates as color-coded pins (Red = Reported, Yellow = Verified, Green = Resolved).
- Basic logic to switch a user role from "Citizen" to "Coordinator" to toggle the "Resolve" button.

## 10. Features NOT Included in Version 1 (Out of Scope)
- Direct Municipal API Integrations.
- Native Mobile App: We will build a responsive web app (PWA).
- In-App Chat/Messaging.
- Monetary Bounties.

---

# Technical Requirements Document (TRD)

## 1. Architecture Overview
Spotlight will utilize a Serverless, Event-Driven Architecture leveraging Firebase as BaaS and React as the SPA.

## 2. Frontend Stack
- Framework: React 18
- Build Tool: Vite
- Language: TypeScript
- Styling: Tailwind CSS
- State Management: React Context API + React Query.

## 3. Backend Stack & Database
- Platform: Firebase
- Database: Firebase Firestore (NoSQL)
- File Storage: Firebase Cloud Storage

## 4. Authentication Method
- Service: Firebase Authentication
- Providers: Google Sign-In (Primary) & Email/Password.

## 5. AI Models & Tools (Mandatory Requirement)
- Core Engine: Google AI Studio (Gemini 1.5 Flash or Pro API).
- Implementation: Strict `response_schema` extraction from images.

## 6. APIs & Third-Party Integrations
- Mapping: Google Maps JavaScript API (or react-leaflet).
- Geolocation: HTML5 Native Geolocation API.
- Image Compression: browser-image-compression library.

## 7. Cloud / Deployment Setup
- Frontend Hosting: Vercel or Firebase Hosting.

## 8. Security Requirements
- Strict Firestore Security Rules for read/write.
- API keys stored in .env.local.

## 9. Performance Requirements
- Load Time FCP < 1.5s.
- 500 issue markers without frame drops.
- Fully responsive on mobile (down to 320px).

---

# App Flow
1. Global Navigation & Layout Shell
2. Authentication Flow (Splash & Login)
3. Map Dashboard (Home Screen)
4. Issue Reporting Flow (The Core AI Journey)
5. Issue Detail Modal (Verification & Resolution)
6. Leaderboard (Impact Dashboard)
7. Profile & Settings

---

# UI/UX Design Brief
1. Visual Identity: Clean Utilities / Modern Minimalist.
2. Color Palette & Status Semantics: 
   - Primary: #2563EB
   - Backgrounds: #F9FAFB, #FFFFFF
   - Text: #111827, #4B5563
   - Status: High (#DC2626), Medium/Verified (#D97706), Resolved (#059669)
3. Typography: Inter, sans-serif
4. Layout Rules: Map fills viewport, control overlays float on top. Bottom sheets for content.
5. Component Styles: FAB, Map Pins, Cards.
6. Mobile vs Desktop Responsiveness.
7. UX Core Principles: Eliminate Form Friction, Zero Loading Blind-spots.

---

# Backend Schema Document
## 1. Authentication & Session Handling
Firebase Authentication automatically creates user documents on first login.

## 2. Main App Collections
- `users`: uid, email, displayName, role ("citizen"|"coordinator"), reputationPoints, etc.
- `issues`: issueId, reporterId, imageUrl, location (GeoPoint), geohash, category, severity, description, status, verificationCount, etc.
- `verifications`: junction table matching `issueId_uid`.

## 3. Relationships & Indexes
Composite indexes needed for maps (geohash, status), dashboard filtering, gamification.

## 4. Security Rules
Identity validation, RBAC for resolving issues, strict verifications.

---

# Implementation Plan
- Phase 1: Project Initialization & Setup
- Phase 2: Authentication & Database Configuration
- Phase 3: Core UI Shell & Navigation
- Phase 4: Integrations - Map & Geolocation
- Phase 5: The Core AI Feature - Multimodal Intake
- Phase 6: Real-Time Data Binding & Issue Interactions
- Phase 7: Gamification & Polish
- Phase 8: Deployment & Submission Requirements
