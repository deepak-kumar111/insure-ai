
import { GoogleGenAI, Type } from "@google/genai";
import { ClaimType, DamageAssessment, DocumentAnalysis } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to convert file to base64 and preserve mimeType
export const fileToGenerativePart = async (file: File): Promise<{ data: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      resolve({ data: base64Data, mimeType: file.type });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const parseJSON = (text: string) => {
  try {
    // Remove code blocks if present
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    // Sometimes models add extra text before/after JSON, try to find the brace
    const jsonStart = cleanText.indexOf('{');
    const jsonEnd = cleanText.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd !== -1) {
       return JSON.parse(cleanText.substring(jsonStart, jsonEnd + 1));
    }
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON Parsing failed", e);
    return {};
  }
};

export const parseIncidentDetails = async (
  description: string,
  rawLocation?: { lat: number; lng: number }
) => {
  const model = "gemini-2.5-flash";
  const prompt = `
    Analyze the following incident description and optional coordinates (Indian Context). 
    Extract the incident date (ISO format if possible, or today's date if implied), 
    a human-readable location address (use coordinates ${JSON.stringify(rawLocation)} to reverse geocode if needed, otherwise use description), 
    and classify the claim type.
    Also, summarize the incident in a professional tone.

    Description: "${description}"
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          incidentDate: { type: Type.STRING },
          location: { type: Type.STRING },
          type: { type: Type.STRING, enum: Object.values(ClaimType) },
          summary: { type: Type.STRING },
        },
      },
    },
  });

  return parseJSON(response.text || "{}");
};

// FEATURE: Analyze images/videos with gemini-3-pro-preview for INR Costs and Breakdown
export const analyzeDamageImage = async (fileData: { data: string; mimeType: string }): Promise<DamageAssessment> => {
  const model = "gemini-3-pro-preview";
  const prompt = `
    Analyze this vehicle damage (image or video frame) for an Indian Insurance Claim context.
    1. Identify all damaged parts.
    2. Assess severity.
    3. Estimate repair costs specifically in Indian Rupees (₹/INR).
    4. Provide a DETAILED cost breakdown:
       - List each damaged part with its estimated replacement/repair cost.
       - Estimate Labor Hours and Rate (e.g., standard INR rates).
       - Paint and Tax.
    5. Analyze coverage based on standard Indian Comprehensive Car Insurance.
    
    Output JSON.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        { inlineData: { mimeType: fileData.mimeType, data: fileData.data } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          severity: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Total Loss'] },
          affectedParts: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedCostRange: { type: Type.STRING },
          summary: { type: Type.STRING },
          breakdown: {
            type: Type.OBJECT,
            properties: {
              parts: { type: Type.NUMBER },
              labor: { type: Type.NUMBER },
              paint: { type: Type.NUMBER },
              tax: { type: Type.NUMBER },
              total: { type: Type.NUMBER },
              currency: { type: Type.STRING },
              // Detailed Breakdown
              partList: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    cost: { type: Type.NUMBER }
                  }
                }
              },
              laborHours: { type: Type.NUMBER },
              laborRate: { type: Type.NUMBER }
            }
          },
          coverageAnalysis: { type: Type.STRING }
        },
      },
    },
  });

  return parseJSON(response.text || "{}");
};

export const processDocumentOCR = async (fileData: { data: string; mimeType: string }): Promise<DocumentAnalysis> => {
  const model = "gemini-2.5-flash"; // Flash is great for OCR
  const prompt = `
    This is an image of a document (potentially a police report or medical report).
    1. Identify the document type.
    2. Transcribe the text into clean Markdown, formatting it to look like a digital report. Convert handwriting to text.
    3. Provide a brief summary of the key findings.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        { inlineData: { mimeType: fileData.mimeType, data: fileData.data } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ['Police Report', 'Medical Report', 'Other'] },
          extractedText: { type: Type.STRING, description: "Markdown formatted text" },
          summary: { type: Type.STRING },
          isReadable: { type: Type.BOOLEAN },
        },
      },
    },
  });

  return parseJSON(response.text || "{}");
};

export const getAIChatSession = () => {
  return ai.chats.create({
    model: 'gemini-3-pro-preview',
    config: {
      thinkingConfig: { thinkingBudget: 32768 },
      systemInstruction: "You are the InsureAI Assistant. Help users with claims, policies, and insurance terms. Be professional, concise, and helpful. Use INR for currency."
    }
  });
};

export const resolveLocationWithMaps = async (lat: number, lng: number): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: "What is the precise street address of this location in India? Return ONLY the address.",
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: { latitude: lat, longitude: lng }
          }
        }
      }
    });
    return response.text || "Unknown Location";
  } catch (error: any) {
    console.error("Maps grounding failed:", error.message || error);
    return "GPS Location Found (Address Lookup Failed)";
  }
};

export const findRepairShops = async (location: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Find 3 highly rated auto body repair shops near ${location}, India. Return a bulleted list with names, ratings and addresses.`,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });
    return {
      text: response.text,
      chunks: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    };
  } catch (error: any) {
    console.error("Search grounding failed:", error.message || error);
    return { text: "Could not find repair shops at this time.", chunks: [] };
  }
};

export const generateInvestigationReport = async (claimData: any) => {
  const model = "gemini-3-pro-preview";
  const prompt = `
    Act as a Senior Insurance Investigator. Review the following claim data for potential fraud, inconsistencies, or high-risk factors.
    
    Claim Data:
    ${JSON.stringify(claimData, null, 2)}

    Provide a detailed report in Markdown format with:
    1. Risk Score (1-10)
    2. Consistency Analysis (Does the description match the damage/type?)
    3. Key Red Flags (if any)
    4. Recommended Next Steps for the Adjuster
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 }
    }
  });
  
  return response.text;
};
