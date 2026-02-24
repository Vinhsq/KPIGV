import { GoogleGenAI } from "@google/genai";

// Ưu tiên theo thứ tự trong AI_INSTRUCTIONS.md
export const MODELS = [
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash'
];

export async function callGeminiAI(prompt: string, modelIndex = 0): Promise<string> {
  // Lấy API key từ localStorage, nếu không có thì lấy process.env (fallback cho build mode hoặc dev mode local)
  const apiKey = localStorage.getItem('geminiApiKey') || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Vui lòng nhập API Key để sử dụng tính năng này.");
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const modelName = MODELS[modelIndex] || MODELS[0];
    
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        temperature: 0.7,
      }
    });

    return response.text || "";
  } catch (error: any) {
    console.error(`Error with model ${MODELS[modelIndex]}:`, error);
    // Nếu vẫn còn model trong danh sách fallback thì thử model tiếp theo
    if (modelIndex < MODELS.length - 1) {
      console.log(`Đang thử lại với model dự phòng: ${MODELS[modelIndex + 1]}`);
      return callGeminiAI(prompt, modelIndex + 1);
    }
    // Hết model để thử, throw lỗi ra ngoài để UI xử lý và báo đỏ
    throw new Error(`Tất cả các model AI đều thất bại. Chi tiết lỗi từ hệ thống: ${error.message ||
      'RESOURCE_EXHAUSTED'}`);
  }
}
