import 'dotenv/config'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

const result = await ai.models.embedContent({
  model: 'gemini-embedding-001',
  contents: 'MOKSHA X is the cultural festival of NIT Agartala.',
  config: {
    outputDimensionality: 768,
    taskType: 'RETRIEVAL_DOCUMENT',
  },
})

console.log('Embedding dimensions:', result.embeddings[0].values.length)
console.log('Embedding test successful!')