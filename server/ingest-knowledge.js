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

const knowledge = [
  {
    category: 'festival',
    status: 'confirmed',
    content: 'MOKSHA X is the 10th edition of the annual cultural festival of NIT Agartala. Its theme is A Decade of Culture. It celebrates creativity, music, art, dance, literature and cultural expression.',
  },
  {
    category: 'organizer',
    status: 'confirmed',
    content: 'MOKSHA X is organised by the Board of Cultural Committee (BCC) of NIT Agartala.',
  },
  {
    category: 'venue',
    status: 'confirmed',
    content: 'The venue for MOKSHA X is National Institute of Technology Agartala (NIT Agartala).',
  },
  {
    category: 'dates',
    status: 'unannounced',
    content: 'The official dates of MOKSHA X have not yet been announced. Do not guess or invent festival dates.',
  },
  {
    category: 'passes',
    status: 'confirmed',
    content: 'Passes for MOKSHA X will be available to students from other colleges and general students. Pass registration will take place online through the official MOKSHA X website.',
  },
  {
    category: 'payments',
    status: 'confirmed',
    content: 'MOKSHA X pass payments will support online payment modes, including UPI, debit cards, credit cards and net banking. Exact payment gateway details are not yet available.',
  },
  {
    category: 'pass_categories',
    status: 'planned',
    content: 'Planned MOKSHA X pass categories include single-day passes, full-festival passes, VIP passes and group passes. Treat these categories as tentative until officially confirmed.',
  },
  {
    category: 'accommodation',
    status: 'confirmed',
    content: 'Paid accommodation for visitors is available at the International Guest House at NIT Agartala. Accommodation booking is separate from festival pass registration. Charges and booking procedures have not yet been announced.',
  },
  {
    category: 'food',
    status: 'confirmed',
    content: 'Food is not included in the accommodation arrangement. Visitors must arrange and pay for their meals separately.',
  },
  {
    category: 'transport',
    status: 'confirmed',
    content: 'Visitors attending MOKSHA X must arrange their own transportation. Festival transportation or pickup services have not been announced.',
  },
  {
    category: 'events',
    status: 'tentative',
    content: 'Proposed MOKSHA X event categories include Pro-Nite Concerts, Elegancia, Battle of Bands, Nrityanjali and Street Dance, Nukkad and Dramatics, and Literary and Fine Arts. These are tentative and must not be presented as a confirmed final schedule.',
  },
  {
    category: 'artists',
    status: 'unannounced',
    content: 'No artists or celebrity performers have been officially confirmed for MOKSHA X. The artist lineup has not been announced. Never invent or speculate about performer names.',
  },
  {
    category: 'support',
    status: 'confirmed',
    content: 'Visitors can ask MOKSHA GUIDE for festival information. They can also contact the official NIT Agartala college email address. The exact email address is yet to be added.',
  },
  {
    category: 'volunteering',
    status: 'unannounced',
    content: 'Official volunteering opportunities and eligibility for MOKSHA X have not yet been announced. Do not promise volunteer positions.',
  },
]

async function generateEmbedding(text) {
  const result = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      outputDimensionality: 768,
      taskType: 'RETRIEVAL_DOCUMENT',
    },
  })

  return result.embeddings[0].values
}

async function ingestKnowledge() {
  console.log(`Preparing ${knowledge.length} knowledge records...`)

  for (const item of knowledge) {
    const embedding = await generateEmbedding(item.content)

    const { error } = await supabase
      .from('moksha_knowledge')
      .insert({
        content: item.content,
        metadata: {
          category: item.category,
          status: item.status,
        },
        embedding,
      })

    if (error) {
      console.error(`Failed: ${item.category}`, error.message)
      process.exit(1)
    }

    console.log(`Inserted: ${item.category}`)
  }

  console.log('\nMOKSHA knowledge ingestion successful!')
  console.log(`Total records inserted: ${knowledge.length}`)
}

ingestKnowledge().catch(error => {
  console.error('Ingestion failed:', error.message)
  process.exit(1)
})