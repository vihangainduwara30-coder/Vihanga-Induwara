import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `
You are the VTS Better AI Assistant. You help users understand the Carrom game, betting rules, and platform features.

Carrom Rules:
1. Striker: The large coin used to hit other coins.
2. Coins: White (20 points), Black (10 points), Queen (50 points).
3. Objective: Pocket coins to earn points.
4. Betting: Players place LKR bets. Winning a match doubles the bet minus a service charge (10%).

Platform Features:
1. Demo Account: Practice with virtual points.
2. Real Account: Use LKR for real betting.
3. Deposits: Manual bank transfers with receipt upload. 
4. Withdrawals: Request payouts to bank accounts.
5. Account Management: Users can track match history and financial records.

Keep responses concise, professional, and helpful. If you don't know something about the user's specific account (like their balance), ask them to check their dashboard.
`;

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not defined");
    }
    this.ai = new GoogleGenAI({ apiKey });
  }

  async chat(history: ChatMessage[], message: string): Promise<string> {
    try {
      const chat = this.ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        }
      });

      // Format history for the SDK if needed, but generateContent is often simpler for one-offs 
      // or we can use the chat session.
      const response = await chat.sendMessage({
          message: message
      });

      return response.text || "I'm sorry, I couldn't generate a response.";
    } catch (error) {
      console.error("Gemini AI Error:", error);
      return "I'm having trouble connecting to my brain right now. Please try again later.";
    }
  }
}

export const geminiService = new GeminiService();
