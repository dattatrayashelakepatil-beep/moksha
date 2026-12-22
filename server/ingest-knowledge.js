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
    status: 'confirmed_categories',
    content: 'MOKSHA X features six main event categories: MAIN ARTIST (headline concert), DJ PERFORMANCE, STAND-UP COMEDY, ELEGANCIA (fashion and couture runway), AAVEG DRAMA (theatre), and MUSIC PERFORMANCE BY MALHAR (campus music collective). Specific performers, dates, venues, and timings are TBA.',
  },
  {
    category: 'competitions',
    status: 'confirmed_categories',
    content: 'MOKSHA X includes six competitions: NLC DEBATE (/competitions/nlc-debate), MODEL UNITED NATIONS (MUN) (/competitions/mun), SHORT FILM COMPETITION (/competitions/short-film), DANCE COMPETITION (/competitions/dance), OPEN MIC (/competitions/open-mic), and NITA GOT LATENT (/competitions/nita-got-latent). Deadlines, fees, prizes, and rules are TBA.',
  },
  {
    category: 'historical_artists',
    status: 'historical_archive',
    content: 'Confirmed past performers who visited previous editions of MOKSHA include: Vishal Dadlani (2012), Monali Thakur (2016), Sona Mohapatra (2017), Jubin Nautiyal (2018), Neeraj Shridhar (2018), Nikhil D\'Souza (2019), Madhur Virli (2025), OnEdge (2025), and Yashraj (2025). These are strictly historical past performers and must NEVER be described as confirmed upcoming performers for MOKSHA X.',
  },
  {
    category: 'merchandise',
    status: 'tba',
    content: 'Official MOKSHA X merchandise can be previewed at /merchandise and ordered at /merchandise/order once official pricing, sizes, and stock are confirmed. Campus collection at NIT Agartala is the planned fulfilment model.',
  },
  {
    category: 'artists',
    status: 'unannounced',
    content: 'No artists or celebrity performers have been officially confirmed for MOKSHA X. The upcoming artist lineup has not been announced. Never invent or speculate about upcoming performer names.',
  },
  {
    category: 'phoenix_experience',
    status: 'confirmed',
    content: 'Visitors can launch the interactive 3D Phoenix experience ("Fly the Moksha Bird") from the navigation bar or hero section to soar through the ruined world and portal.',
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