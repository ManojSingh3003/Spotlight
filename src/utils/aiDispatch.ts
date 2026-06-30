import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Issue, UserProfile } from '../types';
import { GoogleGenAI } from '@google/genai';

export const runDispatchAgent = async (issue: Issue) => {
  try {
    // 1. Fetch coordinators
    const q = query(collection(db, 'users'), where('role', '==', 'coordinator'));
    const snap = await getDocs(q);
    const coordinators: UserProfile[] = snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile));

    if (coordinators.length === 0) return;

    const promptText = `
      You are the Autonomous Dispatch Agent for a smart city platform.
      A civic issue requires immediate attention.
      Issue Category: "${issue.category}"
      Issue Severity: "${issue.severity}"
      Description: "${issue.description}"
      
      Here is the list of available coordinators:
      ${coordinators.map((c, i) => `[ID: ${c.uid}] Name: ${c.displayName}, Agency: ${c.agencyName || 'None'}, Dept: ${c.agencyDept || 'None'}`).join('\n')}
      
      Pick the single most appropriate coordinator to handle this issue based on their agency and department.
    `;

    const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            coordinatorId: { type: "STRING" },
            reasoning: { type: "STRING", description: "1-sentence explanation" }
          },
          required: ["coordinatorId", "reasoning"]
        }
      }
    });

    if (response.text) {
      const result = JSON.parse(response.text);

      if (result.coordinatorId) {
        // Create notification
        await addDoc(collection(db, 'notifications'), {
          userId: result.coordinatorId,
          issueId: issue.id,
          title: "🚨 Urgent: AI Dispatch Assignment",
          message: `Our Autonomous Dispatch Agent has assigned you to this issue. Reason: ${result.reasoning}`,
          read: false,
          createdAt: new Date()
        });
        console.log(`[AI Dispatch]: Assigned issue ${issue.id} to coordinator ${result.coordinatorId}. Reason: ${result.reasoning}`);
      }
    }

  } catch (err) {
    console.error("AI Dispatch Agent failed:", err);
  }
};
