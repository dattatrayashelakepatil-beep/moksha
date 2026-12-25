import 'dotenv/config'
import { GoogleGenAI } from '@google/genai'
import { createClient } from '@supabase/supabase-js'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const result = await ai.models.embedContent({
  model: 'gemini-embedding-001',
  contents: 'MOKSHA X is the cultural festival of NIT Agartala.',
  config: {
    outputDimensionality: 768,
    taskType: 'RETRIEVAL_QUERY',
  },
})

const { data, error } = await supabase.rpc('match_moksha_knowledge', {
  query_embedding: result.embeddings[0].values,
  match_count: 5,
})

if (error) {
  console.error('Supabase search failed:', error.message)
  process.exit(1)
}

console.log('Supabase connection successful!')
console.log('Matching records:', data.length)
console.log(data)