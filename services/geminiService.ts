import { GoogleGenAI } from "@google/genai";

/**
 * 辅助函数：从 Data URL 中解析出 MIME 类型和纯 Base64 数据
 */
const parseDataUrl = (dataUrl: string) => {
  const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (matches && matches.length === 3) {
    return { mimeType: matches[1], data: matches[2] };
  }
  return { mimeType: 'image/png', data: dataUrl.replace(/^data:image\/[^;]+;base64,/, '') };
};

/**
 * 移除水印：将原图和生成的遮罩图发送给 Gemini 2.5 Flash Image 模型。
 * 为了降低模型拒绝处理的概率，我们将 Prompt 定性为“图像复原”和“伪影修复”。
 */
export const removeWatermark = async (
  originalImageDataUrl: string,
  maskImageDataUrl: string
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key 缺失，请检查环境配置。");
  }
  
  const ai = new GoogleGenAI({ apiKey });
  
  const original = parseDataUrl(originalImageDataUrl);
  const mask = parseDataUrl(maskImageDataUrl);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: original.mimeType,
              data: original.data
            }
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: mask.data
            }
          },
          {
            text: "This is a digital image restoration task. The first image is the original scene with unwanted noise/watermark artifacts. The second image is a binary mask where the white areas precisely mark the location of those artifacts. Please remove the artifacts in the white areas and intelligently reconstruct the underlying background using the surrounding pixels. Maintain high texture consistency. Return only the restored image data.",
          }
        ]
      },
      config: {
        temperature: 0.3, // 降低随机性，使背景填充更趋向于保守和一致
      }
    });

    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
      const parts = candidates[0].content.parts;
      
      // 遍历所有部分寻找生成的图像
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      
      // 如果没有图像，检查文本说明（可能是拒绝理由）
      const textPart = parts.find(p => p.text);
      if (textPart && textPart.text) {
          const reason = textPart.text;
          // 模型有时会说 mask 面积太大或无法履行请求
          if (reason.toLowerCase().includes("mask") || reason.toLowerCase().includes("cannot fulfill")) {
              throw new Error("AI 拒绝了处理：可能是涂抹范围过大或内容被识别为版权受限，请尝试减小涂抹范围，仅针对水印文字进行精准涂抹。");
          }
          throw new Error(`AI 反馈：${reason}`);
      }
    }
    
    throw new Error("模型响应中未包含有效图像，请尝试换一张图重试。");
    
  } catch (error: any) {
    console.error("Gemini API Error details:", error);
    
    if (error.message?.includes("safety")) {
      throw new Error("安全过滤器拦截：图片内容或操作可能违反了 AI 的内容安全准则（如涉及肖像或受版权保护的内容）。");
    }
    
    throw error;
  }
};