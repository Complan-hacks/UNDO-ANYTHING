export type ToolEngine = "ai" | "browser" | "server";

export type ToolCategory =
  | "Language & Text"
  | "Code & Concepts"
  | "Everyday & Safety"
  | "Visual & Design"
  | "Numbers & Files";

export type ToolInputType =
  | "text"
  | "image"
  | "text-or-image"
  | "pdf"
  | "audio"
  | "video"
  | "url"
  | "numbers-price"
  | "numbers-loan";

export type ToolOutputLayout =
  | "structured-sections"
  | "mermaid-mindmap"
  | "safety-pack"
  | "scam-audit"
  | "recipe-card"
  | "bill-split"
  | "plain-rewrite"
  | "key-value"
  | "palette"
  | "gradient"
  | "pdf-pages"
  | "audio-player"
  | "tone-meter"
  | "qr-result"
  | "metadata-clean"
  | "calculation"
  | "url-hops"
  | "asset-list"
  | "bpm-meter"
  | "chord-timeline"
  | "image-compare"
  | "forensics";

export type ToolStatus = "ready" | "beta";

export interface ToolExampleInput {
  label?: string;
  text?: string;
  imageUrl?: string;
  sampleType?:
    | "pdf"
    | "audio-speed"
    | "audio-tone"
    | "audio-beat"
    | "audio-noise"
    | "audio-mix"
    | "audio-chord";
  fields?: Record<string, string>;
}

export interface ToolConfig {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  engine: ToolEngine;
  inputType: ToolInputType;
  aiInstruction: string;
  outputLayout: ToolOutputLayout;
  exampleInput: ToolExampleInput;
  icon: string;
  status: ToolStatus;
  disclaimer?: string;
  inputPlaceholder?: string;
  acceptsExtraContext?: boolean;
  extraContextPlaceholder?: string;
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  "Language & Text",
  "Code & Concepts",
  "Everyday & Safety",
  "Visual & Design",
  "Numbers & Files",
];

export const TOOLS: ToolConfig[] = [
  // =========================================================
  // AI TOOLS: TEXT INPUT (1 - 14)
  // =========================================================
  {
    id: "unriddle",
    name: "Unriddle",
    description: "Solve a riddle and explain the answer step by step.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "You are solving a riddle or word puzzle. Provide: 1) **Answer**: the direct answer clearly stated. 2) **Why it works**: break down every clue and wordplay in the riddle line by line. 3) **Alternative readings**: only if the riddle is genuinely ambiguous.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?",
    },
    icon: "HelpCircle",
    status: "ready",
    inputPlaceholder: "Paste a riddle, lateral-thinking puzzle, or cryptic clue...",
  },
  {
    id: "unslang",
    name: "Unslang",
    description: "Decode internet slang, abbreviations, and emoji sequences.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Decode the slang, acronyms, internet shorthand, and emojis in the user's text. Provide: 1) **Plain translation**: rewrite the whole message in clear everyday English. 2) **Term-by-term breakdown**: list each slang word, acronym, or emoji and explain its meaning, tone, and context. Do not invent meanings if a term is unknown—say so clearly.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "ngl that presentation was lowkey mid, no cap 💀 fr though the Q&A ate and left no crumbs, iykyk",
    },
    icon: "MessageSquareQuote",
    status: "ready",
    inputPlaceholder: "Paste a text message, post, slang phrase, or emoji string...",
  },
  {
    id: "unword",
    name: "Unword",
    description: "Break a word down into its prefixes, roots, and suffixes.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Break the given word (or short list of words) into morphological parts and etymology. Provide: 1) **Meaning**: concise definition in plain English. 2) **Word parts**: prefix, root(s), suffix with origin language (Latin, Greek, Old English, etc.) and literal meaning of each part. 3) **Related words**: 3-5 words sharing the same root.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "antidisestablishmentarianism",
    },
    icon: "Split",
    status: "ready",
    inputPlaceholder: "Enter a word (e.g. 'telecommunications' or 'biosphere')...",
  },
  {
    id: "uncode",
    name: "Uncode",
    description: "Explain any code snippet in plain English.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Explain the provided code in clear, plain English for someone learning or reviewing it. Provide: 1) **What it does overall**: 1-2 sentences. 2) **Step-by-step walkthrough**: explain each block or line in plain words. 3) **Inputs & outputs**: what goes in and what comes out. 4) **Gotchas**: any edge cases, side effects, or subtle bugs visible in the snippet.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: `const debounce = <T extends (...args: unknown[]) => void>(fn: T, ms = 300) => {\n  let timer: ReturnType<typeof setTimeout>;\n  return (...args: Parameters<T>) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n};`,
    },
    icon: "Code2",
    status: "ready",
    inputPlaceholder: "Paste code in any programming language...",
  },
  {
    id: "unformula",
    name: "Unformula",
    description: "Break down every symbol and term in a formula or equation.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Explain the mathematical, scientific, or spreadsheet formula provided. Provide: 1) **What it calculates**: one plain sentence. 2) **Every part explained**: list each variable, operator, function, or constant and what it represents. 3) **Worked example**: plug in simple, realistic numbers and show the result step by step.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "A = P * (1 + r / n)^(n * t)",
    },
    icon: "Sigma",
    status: "ready",
    inputPlaceholder: "Paste a math equation, physics formula, or Excel formula...",
  },
  {
    id: "unjargon",
    name: "Unjargon",
    description: "Rewrite dense official, corporate, or academic text in plain words.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Rewrite the provided official, bureaucratic, corporate, or academic text into clear, plain everyday English without losing important facts. Provide: 1) **Plain-language rewrite**: concise, readable version. 2) **Key takeaways**: bullet list of concrete facts or actions required. 3) **Jargon translated**: short glossary of dense phrases mapped to plain meanings.",
    outputLayout: "plain-rewrite",
    exampleInput: {
      text: "Pursuant to Section 4(b) of the municipal directive, stakeholders must leverage cross-functional synergies to remediate non-compliant deliverables prior to the cessation of the Q3 remediation window, failing which administrative penalties may accrue.",
    },
    icon: "FileText",
    status: "ready",
    inputPlaceholder: "Paste dense legal, corporate, government, or academic text...",
  },
  {
    id: "unanger",
    name: "Unanger",
    description: "Rewrite an angry or heated message calmly and constructively.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "De-escalate the user's angry or frustrated message while keeping their legitimate core point and boundaries intact. Provide: 1) **Calm, firm version**: ready-to-send rewrite that is respectful, clear, and non-accusatory. 2) **Shorter version**: a brief 2-3 sentence option. 3) **What changed**: note which triggers or insults were removed while keeping the core request.",
    outputLayout: "plain-rewrite",
    exampleInput: {
      text: "Are you seriously kidding me?! This is the THIRD time you broke the deployment on Friday afternoon without testing anything. Fix your mess right now or don't bother coming to Monday's meeting!",
    },
    icon: "HeartHandshake",
    status: "ready",
    inputPlaceholder: "Paste the heated draft you want to calm down...",
  },
  {
    id: "unending",
    name: "Unending",
    description: "Write a fresh, plausible new ending for a story you provide.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Read the story or ending provided by the user, briefly identify what the current climax or ending does, and write a compelling new alternative ending that stays consistent with the characters, tone, and setup. Provide: 1) **Where the story pivots**: 1-2 sentences. 2) **New ending**: well-paced narrative resolution. 3) **Why it fits**: brief note on character/theme payoff.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "Maya spent ten years building a clockwork lighthouse on a dry salt flat where no ship had sailed in a century. On the final night, she lit the lantern anyway, watched the beam sweep across empty dust, packed her tools, and walked away before dawn.",
    },
    icon: "BookOpenCheck",
    status: "ready",
    inputPlaceholder: "Paste a story, plot summary, or an ending you want rewritten...",
  },
  {
    id: "uninvent",
    name: "Uninvent",
    description: "Imagine how daily life would work if something was never invented.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Explore a counterfactual world in which the named invention or technology never existed. Provide: 1) **What disappears immediately**: direct functions we lose. 2) **What replaces it**: realistic historical or low-tech workarounds societies would use. 3) **Ripple effects**: surprising changes to cities, jobs, culture, or daily habits.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "Refrigeration",
    },
    icon: "Compass",
    status: "ready",
    inputPlaceholder: "Enter any invention (e.g. 'Concrete', 'GPS', 'The zipper')...",
  },
  {
    id: "unsalt",
    name: "Unsalt",
    description: "Rescue a dish that turned out too salty, spicy, sour, or sweet.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Help the user rescue an over-seasoned dish. Ask/infer the dish type from their description and provide: 1) **Quick fixes right now**: ranked from fastest/least disruptive to full dilution (e.g., dairy/fat, acid balance, unsalted starch/broth, pairing with bland sides). 2) **What NOT to do**: debunk myths if relevant (note that a raw potato only absorbs liquid, not selectively salt). 3) **Exact portion tip**: practical kitchen amounts.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "I accidentally poured way too much soy sauce and chili flakes into a big pot of vegetable stir-fry noodles. It's way too salty and burning hot.",
    },
    icon: "Utensils",
    status: "ready",
    inputPlaceholder: "Describe the dish and what went wrong (too salty, too spicy, too sour)...",
  },
  {
    id: "unscam",
    name: "Unscam",
    description: "Inspect a message for scam tactics and red flags.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Analyse the message for scam, phishing, social-engineering, or fraud warning signs. STRICT SAFETY RULE: You MUST NEVER declare a message 'safe', 'legitimate', or 'guaranteed real'. If you find no red flags, state literally: 'No warning signs found' and remind the user to verify independently through official channels. Structure your response as: 1) **Assessment**: either list the risk level (High / Medium / Low warning signs) OR 'No warning signs found'. 2) **Warning signs detected**: bullet list explaining each tactic (urgency, spoofed sender, suspicious link, payment method, impersonation, grammar, etc.). 3) **What to do next**: safe verification steps without clicking links in the message.",
    outputLayout: "scam-audit",
    exampleInput: {
      text: "URGENT: Your Parcel #US-99482 is held at customs due to unpaid $2.95 fee. Pay within 12 hours at http://track-parcel-verify.info/pay or package will be returned.",
    },
    icon: "ShieldAlert",
    status: "ready",
    disclaimer:
      "Safety rule: Unscam never guarantees a message is safe. Always verify links and requests through official channels.",
    inputPlaceholder: "Paste a suspicious email, SMS, DM, or job offer...",
  },
  {
    id: "unterms",
    name: "Unterms",
    description: "Summarise dense terms of service or contracts in plain language.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Summarise what the user is agreeing to in plain, neutral language. STRICT SAFETY RULE: Always state clearly at the top and bottom that this summary is for informational purposes only and is NOT legal advice. Structure your response as: 1) **Disclaimer**: Not legal advice. 2) **What you are agreeing to**: core rights & obligations. 3) **Watch-outs**: auto-renewal, arbitration, broad data/content licensing, termination, fees, or liability limits (only mention what is actually in the text). 4) **Missing/unclear parts**: note anything truncated or ambiguous.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "By clicking Accept, you grant Company a worldwide, perpetual, irrevocable, royalty-free, sublicensable license to host, reproduce, modify, and distribute any User Content you upload. Subscriptions automatically renew annually at the then-current rate unless cancelled 30 days prior. Any dispute shall be resolved exclusively by binding individual arbitration, waiving class action rights.",
    },
    icon: "Scale",
    status: "ready",
    disclaimer: "Not legal advice. Consult a qualified lawyer for legal decisions.",
    inputPlaceholder: "Paste terms of service, privacy policy, or contract clauses...",
  },
  {
    id: "unhype",
    name: "Unhype",
    description: "Separate verifiable claims from marketing hype and puffery.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Break down marketing copy, product pitches, or press releases into concrete facts vs unverified hype. Provide: 1) **Concrete claims**: specific measurable statements that could be checked. 2) **What would need proof**: claims lacking evidence, methodology, sample size, or comparison baseline. 3) **Pure hype / puffery**: vague buzzwords or subjective superlatives. 4) **Questions to ask before buying/believing**: 3 sharp questions.",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "Our revolutionary AI-powered QuantumSleep Mattress uses NASA-inspired bio-adaptive foam to deliver 300% deeper recovery overnight. Clinically loved by elite athletes worldwide—wake up completely transformed from day one!",
    },
    icon: "MegaphoneOff",
    status: "ready",
    inputPlaceholder: "Paste an ad, landing page copy, or product pitch...",
  },
  {
    id: "uncomplicate",
    name: "Uncomplicate",
    description: "Explain a complex concept simply and draw a Mermaid mind map.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Explain the topic in plain, accessible English AND generate a valid Mermaid diagram (mindmap or flowchart TD) that visually breaks it down. STRICT FORMATTING RULE: Put the Mermaid diagram inside a single fenced code block marked ```mermaid ... ``` with valid Mermaid syntax. Avoid special characters like parentheses or quotes inside unquoted Mermaid labels, keep node labels short (2-5 words), and prefer `mindmap` or `flowchart TD` syntax that renders cleanly. Provide: 1) **Simple explanation**: 2-3 clear paragraphs with an everyday analogy. 2) **Key building blocks**: 3-5 bullets. 3) **Visual map**: the ```mermaid code block.",
    outputLayout: "mermaid-mindmap",
    exampleInput: {
      text: "How HTTPS and public-key encryption keep browser traffic private",
    },
    icon: "Network",
    status: "ready",
    inputPlaceholder: "Enter a complex topic, system, or concept to simplify...",
  },

  // =========================================================
  // AI TOOLS: IMAGE INPUT (15 - 30)
  // =========================================================
  {
    id: "unbox",
    name: "Unbox",
    description: "Identify an unfamiliar object, tool, or gadget from a photo.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Identify what is shown in the image. Provide: 1) **What this is**: name and category (state uncertainty honestly if unclear). 2) **What it is used for**: primary purpose and how it works. 3) **Key visible features**: parts or markings you can observe. 4) **How to verify**: model numbers, ports, or labels to check.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unbox.svg",
      label: "Sample mystery connector adapter",
    },
    icon: "PackageOpen",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: where did you find it, or how big is it?",
  },
  {
    id: "unmeme",
    name: "Unmeme",
    description: "Explain the references, irony, and joke behind a meme.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Explain why this meme or comic is meant to be funny. Provide: 1) **The joke in one line**. 2) **Template & origin**: the meme format or cultural reference if recognizable. 3) **How the text and image play off each other**: break down the setup, subversion, or irony.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unmeme.svg",
      label: "Sample developer meme",
    },
    icon: "Laugh",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: any context about where it was posted",
  },
  {
    id: "unstain",
    name: "Unstain",
    description: "Identify a likely stain type and suggest safe removal steps.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Inspect the stain and surface in the photo (plus any user context). STRICT SAFETY RULE: Always include a prominent warning NEVER to mix cleaning chemicals (especially bleach + ammonia, or bleach + vinegar/acids, which create toxic gases), and advise patch-testing on a hidden area first. Provide: 1) **Chemical safety warning** (prominent). 2) **Likely stain & surface**: best assessment based on visual cues. 3) **Step-by-step removal**: gentle-first approach. 4) **What to avoid**: e.g. hot water/dryer heat on protein or ink stains.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unstain.svg",
      label: "Sample coffee stain on fabric",
    },
    icon: "Droplets",
    status: "ready",
    disclaimer:
      "Safety warning: Never mix cleaning chemicals (such as bleach with ammonia or vinegar). Test any treatment on a hidden spot first.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: what material is it (cotton, wool, carpet, wood)?",
  },
  {
    id: "unclutter",
    name: "Unclutter",
    description: "Turn a photo of a messy room or desk into an action plan.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Create a practical, non-judgmental step-by-step tidying plan based on the messy space shown. Provide: 1) **5-minute quick wins**: obvious trash, dishes, or large items to clear first for instant momentum. 2) **Zone-by-zone plan**: group visible items into Keep / Relocate / Donate / Trash categories based on what is actually in the photo. 3) **Simple storage tweaks**: concrete ways to keep this specific space clear.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unclutter.svg",
      label: "Sample cluttered desk",
    },
    icon: "LayoutGrid",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: how much time do you have (e.g. 20 minutes)?",
  },
  {
    id: "unbuild",
    name: "Unbuild",
    description: "Break an object down into its visible parts and how they fit.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Analyse the object or mechanism in the photo and break it down structurally. Provide: 1) **Main sub-assemblies / parts**: list visible components and their roles. 2) **How they fit together**: joints, fasteners, hinges, or mechanical/structural relationships. 3) **Disassembly / inspection notes**: safe order of steps if someone were taking it apart (noting springs, adhesives, or electrical hazards if applicable).",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unbuild.svg",
      label: "Sample mechanical desk lamp",
    },
    icon: "Wrench",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: are you trying to repair, clean, or understand it?",
  },
  {
    id: "uncook",
    name: "Uncook",
    description: "Estimate the likely recipe and steps from a food photo.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Reverse-engineer a likely recipe from the food photo. STRICT RULE: Clearly label the result as a **Best guess** since hidden ingredients, seasonings, and exact proportions cannot be known with certainty from a photo alone. Provide: 1) **Best guess dish name** and cuisine style. 2) **Likely ingredients** (visible vs inferred aromatics/seasonings, clearly separated). 3) **Estimated steps**: clear cooking method to recreate it. 4) **Possible allergens**: common allergens likely present (mark as estimates).",
    outputLayout: "recipe-card",
    exampleInput: {
      imageUrl: "/examples/uncook.svg",
      label: "Sample pasta dish photo",
    },
    icon: "ChefHat",
    status: "ready",
    disclaimer:
      "Best guess: Hidden ingredients, oils, and allergens cannot be confirmed from a photo alone.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: dietary restrictions or ingredients you noticed",
  },
  {
    id: "unerror",
    name: "Unerror",
    description: "Read an error screenshot, explain the cause, and suggest fixes.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Read the error screenshot carefully (transcribe the exact key error code/message first). Provide: 1) **What happened**: plain-English explanation of the error. 2) **Most likely causes**: ranked from most common to less common. 3) **How to fix it**: concrete, actionable steps or commands to check and resolve it.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unerror.svg",
      label: "Sample terminal build error screenshot",
    },
    icon: "Bug",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: OS, framework, or what you were doing when it failed",
  },
  {
    id: "unscribble",
    name: "Unscribble",
    description: "Transcribe handwritten notes or whiteboards into clean text.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Transcribe all handwritten text in the image as faithfully as possible into clean typed text, preserving headings, bullet points, and structure. Mark any genuinely illegible words as `[illegible]` or `[unclear: best guess?]` rather than guessing silently. Provide: 1) **Typed transcript**. 2) **Unclear words** (if any).",
    outputLayout: "plain-rewrite",
    exampleInput: {
      imageUrl: "/examples/unscribble.svg",
      label: "Sample handwritten meeting notes",
    },
    icon: "PenLine",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: topic of the notes to help with technical terms",
  },
  {
    id: "unlabel",
    name: "Unlabel",
    description: "Decode laundry and clothing care tag symbols.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Read every visible laundry care symbol and label text on the clothing tag. Provide: 1) **Symbol-by-symbol breakdown**: explain Wash, Bleach, Dry, Iron, and Professional Care symbols visible in left-to-right order (including temperature dots/numbers and bars underneath). 2) **Simple care summary**: short plain-English washing & drying instructions.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unlabel.svg",
      label: "Sample clothing care tag",
    },
    icon: "Tag",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: fabric type if not visible on the tag",
  },
  {
    id: "unbill",
    name: "Unbill",
    description: "Extract bill items, verify the math, and calculate an even split.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Transcribe the receipt or bill accurately. Provide: 1) **Line items**: list each item, quantity, and price. 2) **Math check**: sum the line items, compare with subtotal, tax, tip/service charge, and printed total—explicitly call out any arithmetic discrepancy or unreadable lines. 3) **Per-person split**: calculate equal splits for 2, 3, and 4 people (or the number of people specified in the user's extra context).",
    outputLayout: "bill-split",
    exampleInput: {
      imageUrl: "/examples/unbill.svg",
      label: "Sample cafe receipt",
    },
    icon: "Receipt",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: number of people splitting (e.g. 'Split 3 ways')",
  },
  {
    id: "unmistake",
    name: "Unmistake",
    description: "Find the very first wrong step in a handwritten or typed maths solution.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Inspect the maths problem and each step of the solution shown in the image. Provide: 1) **First wrong step**: point to the exact line/step where the first error occurs and explain why it is wrong (or state if every step shown is mathematically valid). 2) **Corrected continuation**: solve accurately from that step onward. 3) **Final answer**.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unmistake.svg",
      label: "Sample algebra solution with step error",
    },
    icon: "AlertCircle",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: clarify any hard-to-read step",
  },
  {
    id: "unfont",
    name: "Unfont",
    description: "Identify the likely typeface in an image and suggest free alternatives.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Analyse the typography in the image (serif vs sans-serif, stroke contrast, x-height, terminals, distinctive letters like 'g', 'a', 'R', 'Q'). STRICT RULE: Label all font identifications as **Best guess**. Provide: 1) **Best guess font matches**: 2-3 likely typefaces with visual reasons. 2) **Free open-source alternatives**: 3-4 Google Fonts or open-source matches (e.g., Inter, IBM Plex Sans, Source Serif 4, Space Grotesk, etc.) and where they differ slightly.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unfont.svg",
      label: "Sample editorial typography specimen",
    },
    icon: "Type",
    status: "ready",
    disclaimer: "Best guess: Font matches from raster images are visual estimates.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: specify which text in the image you want matched",
  },
  {
    id: "unprompt",
    name: "Unprompt",
    description: "Reverse-engineer a likely prompt behind an AI-generated image.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Reverse-engineer a clear, reusable text-to-image prompt that could produce an image like the one uploaded. STRICT RULE: Label the result as a **Best guess**. Provide: 1) **Best guess prompt**: one copy-ready prompt describing subject, composition, lighting, color palette, medium/style, and camera/lens feel. 2) **Style & composition breakdown**: separate subject, lighting, mood, and medium keywords.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unprompt.svg",
      label: "Sample stylized illustration",
    },
    icon: "Sparkles",
    status: "ready",
    disclaimer: "Best guess: Exact original prompts cannot be recovered from pixels.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: target model style (photoreal, vector, watercolor, etc.)",
  },
  {
    id: "unsketch",
    name: "Unsketch",
    description: "Break a photo or artwork down into a step-by-step drawing guide.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Turn the subject in the image into an approachable step-by-step drawing guide for a beginner/intermediate artist. Provide: 1) **Basic shapes & proportions**: circles, boxes, center lines, and proportions to sketch lightly first. 2) **Step-by-step build**: 5-7 clear ordered drawing steps from silhouette to details. 3) **Shading & values**: where the light comes from, key shadows, and highlights.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unsketch.svg",
      label: "Sample coffee mug still life",
    },
    icon: "PencilRuler",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: medium (pencil, ink, digital) or skill level",
  },
  {
    id: "undesign",
    name: "Undesign",
    description: "Extract a layout blueprint, grid, and hierarchy from a UI screenshot.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Reverse-engineer the UI/website screenshot into a clean layout blueprint. Provide: 1) **Page structure & grid**: header, navigation, columns, sections, spacing rhythm. 2) **Visual hierarchy**: primary/secondary/tertiary focus elements. 3) **Color & typography system**: surface/background/text/accent roles and font pairing feel. 4) **Component inventory**: reusable UI components needed to rebuild it.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/undesign.svg",
      label: "Sample SaaS layout screenshot",
    },
    icon: "PanelsTopLeft",
    status: "ready",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: target stack (Tailwind, Figma, HTML/CSS)",
  },
  {
    id: "unpack",
    name: "Unpack",
    description: "Inspect ingredients, nutrition, serving size, and danger level for a product or food.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text-or-image",
    aiInstruction:
      "Analyse the food, drink, household product, or plant/item from the user's photo and/or product name, incorporating any Open Food Facts data provided by the server. STRICT SAFETY RULES:\n1. Assign ONE Danger Level from this exact scale: **Green** (generally edible/low concern for most people without listed allergies), **Yellow** (consume/use with moderation—e.g. high sugar/sodium/caffeine/additives), **Orange** (caution—ultra-processed, strong irritants, or significant health/safety warnings), **Red** (hazardous / do not ingest / high risk), **Black** (poisonous or not edible).\n2. NEVER say a wild mushroom, wild berry, or wild plant is safe to eat! For any wild mushroom or unidentified wild plant, set Danger Level to **Red** or **Black** (or **Not enough information**) and explicitly warn never to eat wild plants/mushrooms based on a photo or AI.\n3. Always state the **Reason** for the level and list **Allergens**.\n4. If nutrition, serving size, or ingredients are missing or unreadable, explicitly write **Not enough information** for those fields instead of inventing facts. Mark any visual estimates clearly as *(Estimated)*.",
    outputLayout: "safety-pack",
    exampleInput: {
      text: "Nutella Hazelnut Spread 400g",
    },
    icon: "ScanSearch",
    status: "ready",
    disclaimer:
      "Checks Open Food Facts for packaged foods when available. Missing fields show 'Not enough information'. Never eat wild mushrooms or plants based on an AI check.",
    inputPlaceholder: "Type a product name, barcode, or ingredients—or upload a product/label photo...",
  },

  // =========================================================
  // BROWSER TOOLS (NO AI, FILES NEVER LEAVE DEVICE) (31 - 40)
  // =========================================================
  {
    id: "unthread",
    name: "Unthread",
    description: "Join pasted social thread posts into one clean, readable article.",
    category: "Language & Text",
    engine: "browser",
    inputType: "text",
    aiInstruction: "",
    outputLayout: "plain-rewrite",
    exampleInput: {
      text: `1/4 Why do tiny software tools feel so much faster than bloated suites?\n\nBecause every feature you don't add is zero UI clutter, zero loading spinner, and zero guesswork.\n\n2/4 Think about a pocket calculator vs a spreadsheet.\n\nWhen you only need one answer, opening a 40 MB workbook adds friction before you even type a number.\n\n3/4 Good tools do one reverse step cleanly:\n- Take one messy input\n- Show the parts clearly\n- Let you copy or download and move on\n\n4/4 That's the entire philosophy behind single-purpose utilities. Keep them sharp and fast. #software #design`,
    },
    icon: "ListOrdered",
    status: "ready",
    disclaimer: "Runs 100% in your browser. Your text never leaves your device.",
    inputPlaceholder: "Paste thread posts (1/N, numbered tweets, timestamps, @handles)...",
  },
  {
    id: "unprice",
    name: "Unprice",
    description: "Find original cost from selling price, tax %, and markup or margin %.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "numbers-price",
    aiInstruction: "",
    outputLayout: "calculation",
    exampleInput: {
      fields: {
        sellingPrice: "118",
        taxPercent: "18",
        ratePercent: "25",
        mode: "markup",
      },
    },
    icon: "Calculator",
    status: "ready",
    disclaimer: "Runs 100% in your browser using exact arithmetic.",
  },
  {
    id: "unloan",
    name: "Unloan",
    description: "Solve yearly interest rate (by bisection) and total interest from EMI.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "numbers-loan",
    aiInstruction: "",
    outputLayout: "calculation",
    exampleInput: {
      fields: {
        principal: "100000",
        emi: "8884.88",
        months: "12",
      },
    },
    icon: "Landmark",
    status: "ready",
    disclaimer: "Runs 100% in your browser using numerical bisection.",
  },
  {
    id: "unspeed",
    name: "Unspeed",
    description: "Restore sped-up or slowed audio with a speed slider and WAV export.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "audio-player",
    exampleInput: {
      sampleType: "audio-speed",
      label: "Sample 1.5x sped-up chime audio",
    },
    icon: "Gauge",
    status: "ready",
    disclaimer: "Runs 100% in your browser via Web Audio API. Audio never leaves your device.",
  },
  {
    id: "untag",
    name: "Untag",
    description: "Inspect hidden image EXIF/metadata and download a stripped clean copy.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "metadata-clean",
    exampleInput: {
      imageUrl: "/examples/untag.svg",
      label: "Sample image for metadata check",
    },
    icon: "FileX2",
    status: "ready",
    disclaimer: "Runs 100% in your browser. Re-encodes pixels via Canvas to strip EXIF/GPS tags.",
  },
  {
    id: "unscan",
    name: "Unscan",
    description: "Decode a QR code from an image and inspect the link before opening.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "qr-result",
    exampleInput: {
      imageUrl: "/examples/unscan-qr.png",
      label: "Sample QR code image",
    },
    icon: "QrCode",
    status: "ready",
    disclaimer: "Runs 100% in your browser using jsQR. Inspect URLs carefully before opening.",
  },
  {
    id: "unpalette",
    name: "Unpalette",
    description: "Extract the dominant colours from an image with one-click copy.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "palette",
    exampleInput: {
      imageUrl: "/examples/unpalette.svg",
      label: "Sample colour study image",
    },
    icon: "Palette",
    status: "ready",
    disclaimer: "Runs 100% in your browser by sampling pixel clusters.",
  },
  {
    id: "ungradient",
    name: "Ungradient",
    description: "Pick points on an image to generate clean CSS gradient code.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "gradient",
    exampleInput: {
      imageUrl: "/examples/ungradient.svg",
      label: "Sample colour transition image",
    },
    icon: "Pipette",
    status: "ready",
    disclaimer: "Runs 100% in your browser. Click anywhere on the image to add or adjust stops.",
  },
  {
    id: "unbind",
    name: "Unbind",
    description: "Split PDF pages into PNG images and download one or all as a ZIP.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "pdf",
    aiInstruction: "",
    outputLayout: "pdf-pages",
    exampleInput: {
      sampleType: "pdf",
      label: "Sample 3-page PDF document",
    },
    icon: "FileStack",
    status: "ready",
    disclaimer: "Runs 100% in your browser with pdfjs-dist and JSZip. Files never leave your device.",
  },
  {
    id: "untone",
    name: "Untone",
    description: "Detect the dominant frequency (Hz) and musical note of an audio tone.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "tone-meter",
    exampleInput: {
      sampleType: "audio-tone",
      label: "Sample A4 (440 Hz) pure tone WAV",
    },
    icon: "AudioLines",
    status: "ready",
    disclaimer: "Runs 100% in your browser via Web Audio API autocorrelation/FFT.",
  },

  // =========================================================
  // BATCH 2 TOOLS (41 - 57)
  // =========================================================
  {
    id: "unshort",
    name: "Unshort",
    description: "Reveal the real destination URL and redirect chain behind a shortened link.",
    category: "Everyday & Safety",
    engine: "server",
    inputType: "url",
    aiInstruction: "",
    outputLayout: "url-hops",
    exampleInput: {
      text: "https://httpbin.org/redirect/2",
    },
    icon: "Link2",
    status: "ready",
    disclaimer:
      "Follows public HTTP redirects server-side without opening the page in your browser.",
    inputPlaceholder: "Paste a shortened URL (e.g. https://bit.ly/... or https://t.co/...)",
  },
  {
    id: "unclickbait",
    name: "Unclickbait",
    description: "Cut through a clickbait headline or article link to get the direct answer.",
    category: "Language & Text",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "The user gave a clickbait headline, teaser post, or article URL (whose readable text may be attached). Give the direct, no-fluff factual answer in 1-2 sentences right at the top. If only a headline was supplied and the hidden fact is unknown without reading the article or searching, state clearly what the headline is withholding and avoid inventing facts.",
    outputLayout: "plain-rewrite",
    exampleInput: {
      text: "Doctors Are Shocked By This One 3-Ingredient Morning Drink That Melts Belly Fat While You Sleep — See Why Nobody Told You!",
    },
    icon: "Newspaper",
    status: "ready",
    inputPlaceholder: "Paste a clickbait headline or article URL...",
  },
  {
    id: "unsubscribe",
    name: "Unsubscribe",
    description: "Find exact step-by-step instructions to cancel a subscription or service.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "text",
    aiInstruction:
      "Provide clear, accurate step-by-step instructions to cancel the named subscription or service (including web vs Apple App Store / Google Play billing paths). STRICT ACCURACY RULE: Never invent or guess an unverified URL. Only mention a URL if it was provided by the user or fetched in context; otherwise guide the user by exact menu names (e.g., Account > Billing > Cancel Plan).",
    outputLayout: "structured-sections",
    exampleInput: {
      text: "Adobe Creative Cloud",
    },
    icon: "UserMinus",
    status: "ready",
    disclaimer: "Menus vary by region and billing platform (Web vs App Store / Google Play).",
    inputPlaceholder: "Enter a service name or paste its billing/help page URL...",
  },
  {
    id: "unbeat",
    name: "Unbeat",
    description: "Measure the tempo (BPM) of a song with a synced metronome preview.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "bpm-meter",
    exampleInput: {
      sampleType: "audio-beat",
      label: "Sample 120 BPM drum pulse WAV",
    },
    icon: "Activity",
    status: "ready",
    disclaimer: "Runs 100% in your browser via Web Audio onset autocorrelation.",
  },
  {
    id: "unrecord",
    name: "Unrecord",
    description: "Turn a screen recording into a written step-by-step how-to guide.",
    category: "Code & Concepts",
    engine: "ai",
    inputType: "video",
    aiInstruction:
      "You are given chronological keyframe screenshots captured from a user's screen recording. Write a clean, numbered list of step-by-step instructions describing the exact UI actions shown across the frames (buttons clicked, menus opened, fields typed, settings changed). Only describe what is visibly shown.",
    outputLayout: "structured-sections",
    exampleInput: {
      label: "Upload an MP4 or WebM screen recording (max 8 MB)",
    },
    icon: "Video",
    status: "ready",
    disclaimer:
      "Keyframes are extracted locally in your browser before sending screenshots to AI.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: what task was the recording demonstrating?",
  },
  {
    id: "unasset",
    name: "Unasset",
    description: "Extract downloadable images, icons, media, and file links from a webpage.",
    category: "Code & Concepts",
    engine: "server",
    inputType: "url",
    aiInstruction: "",
    outputLayout: "asset-list",
    exampleInput: {
      text: "https://example.com",
    },
    icon: "FolderDown",
    status: "ready",
    disclaimer:
      "Fetches public HTML server-side to list linked images, icons, media, and downloads.",
    inputPlaceholder: "Enter a webpage URL (e.g. https://example.com)...",
  },
  {
    id: "unsing",
    name: "Unsing",
    description: "Transcribe sung vocals or speech from an audio file into written lyrics.",
    category: "Language & Text",
    engine: "ai",
    inputType: "audio",
    aiInstruction:
      "Transcribe the sung lyrics or spoken words from the uploaded audio clip cleanly without inventing lines.",
    outputLayout: "plain-rewrite",
    exampleInput: {
      sampleType: "audio-speed",
      label: "Sample audio clip",
    },
    icon: "Mic",
    status: "ready",
    disclaimer: "Sends audio to Groq Whisper / Gemini for transcription (max 8 MB).",
  },
  {
    id: "unshrink",
    name: "Unshrink",
    description: "Upscale a small or blurry image 2×/4× with sharpening in the browser.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "image-compare",
    exampleInput: {
      imageUrl: "/examples/unbox.svg",
      label: "Sample low-res graphic",
    },
    icon: "Maximize2",
    status: "ready",
    disclaimer:
      "Runs 100% in your browser using high-quality resampling + unsharp mask sharpening.",
  },
  {
    id: "uncolourless",
    name: "Uncolourless",
    description: "Colorize black-and-white photos into full-colour pictures.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction: "Colorize a monochrome photo into realistic natural colour.",
    outputLayout: "image-compare",
    exampleInput: {
      imageUrl: "/examples/unsketch.svg",
      label: "Sample monochrome sketch",
    },
    icon: "Contrast",
    status: "beta",
    disclaimer:
      "Beta test: requires a generative image-to-image model (unavailable on current free-tier quotas).",
  },
  {
    id: "unfade",
    name: "Unfade",
    description: "Restore washed-out contrast and colour casts in faded photographs.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "image-compare",
    exampleInput: {
      imageUrl: "/examples/unfade.svg",
      label: "Sample faded warm-cast photo",
    },
    icon: "SunMedium",
    status: "ready",
    disclaimer:
      "Runs locally via per-channel histogram auto-levels & sharpening. Does not repair physical tears.",
  },
  {
    id: "unnoise",
    name: "Unnoise",
    description: "Strip steady background hiss and hum from an audio recording.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "audio-player",
    exampleInput: {
      sampleType: "audio-noise",
      label: "Sample noisy 440 Hz tone with hiss",
    },
    icon: "VolumeX",
    status: "ready",
    disclaimer: "Runs 100% in your browser using STFT spectral subtraction + 80 Hz high-pass filter.",
  },
  {
    id: "uncrop",
    name: "Uncrop",
    description: "Use AI to extend a cropped photo outward beyond its original edges.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction: "Outpaint an image beyond its original borders.",
    outputLayout: "image-compare",
    exampleInput: {
      imageUrl: "/examples/unprompt.svg",
      label: "Sample cropped scene",
    },
    icon: "Crop",
    status: "beta",
    disclaimer:
      "Beta test: requires a generative AI outpainting model (unavailable on current free-tier quotas).",
  },
  {
    id: "unfilter",
    name: "Unfilter",
    description: "Estimate the unfiltered original by neutralizing heavy colour tint filters.",
    category: "Visual & Design",
    engine: "browser",
    inputType: "image",
    aiInstruction: "",
    outputLayout: "image-compare",
    exampleInput: {
      imageUrl: "/examples/unfilter.svg",
      label: "Sample sepia-tinted photo",
    },
    icon: "SlidersHorizontal",
    status: "ready",
    disclaimer:
      "Best estimate: runs locally using Gray-World white balance and luminance normalization.",
  },
  {
    id: "unfake",
    name: "Unfake",
    description: "Inspect an image for AI-generation artifacts, metadata clues, and ELA patterns.",
    category: "Everyday & Safety",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Inspect the uploaded image carefully for visual signs of AI generation or photo manipulation (anatomy/fingers, distorted text, impossible reflections, lighting/shadow mismatches, repetitive textures, overly smooth skin/edges). STRICT HONESTY RULE: Never claim 100% certainty. Report observed indicators clearly under: 1) **Forensic Assessment** (Strong AI/edit indicators / Mixed signals / No obvious visual artifacts found), 2) **Specific Visual Clues**, 3) **Limitations** (compression or resizing can hide or mimic artifacts).",
    outputLayout: "forensics",
    exampleInput: {
      imageUrl: "/examples/unprompt.svg",
      label: "Sample synthetic scene",
    },
    icon: "ShieldCheck",
    status: "ready",
    disclaimer:
      "Combines browser Error Level Analysis (ELA) + EXIF metadata check with AI visual inspection. Results are indicators, not proof.",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: where did this image come from?",
  },
  {
    id: "unmix",
    name: "Unmix",
    description: "Separate a stereo song into center-focused vocals and side instrumental WAVs.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "audio-player",
    exampleInput: {
      sampleType: "audio-mix",
      label: "Sample stereo mix (centered vocal + wide synth)",
    },
    icon: "Layers",
    status: "ready",
    disclaimer:
      "Runs locally via stereo Mid/Side separation. Works best on stereo tracks with center-panned vocals.",
  },
  {
    id: "unchord",
    name: "Unchord",
    description: "Analyse an audio clip's chromagram to detect the musical chords played.",
    category: "Numbers & Files",
    engine: "browser",
    inputType: "audio",
    aiInstruction: "",
    outputLayout: "chord-timeline",
    exampleInput: {
      sampleType: "audio-chord",
      label: "Sample C → G → Am → F chord progression WAV",
    },
    icon: "Music",
    status: "ready",
    disclaimer: "Runs 100% in your browser via 12-bin Goertzel chromagram template matching.",
  },
  {
    id: "unsearch",
    name: "Unsearch",
    description: "Identify what is in a photo and launch reverse image/web searches.",
    category: "Visual & Design",
    engine: "ai",
    inputType: "image",
    aiInstruction:
      "Identify the exact subject, artwork, product, brand, landmark, or transcribed text shown in this image to help the user find its original source. Provide: 1) **Likely Subject / Source**, 2) **Visible Identifying Text or Marks**, 3) **Key Details for Verification**.",
    outputLayout: "structured-sections",
    exampleInput: {
      imageUrl: "/examples/unbox.svg",
      label: "Sample product/object photo",
    },
    icon: "SearchCheck",
    status: "ready",
    disclaimer:
      "Identifies subjects via AI and generates reverse-search launch links (Google Images, TinEye, Yandex).",
    acceptsExtraContext: true,
    extraContextPlaceholder: "Optional: what are you hoping to find about this image?",
  },
];

export function getToolById(id: string): ToolConfig | undefined {
  return TOOLS.find((t) => t.id === id);
}
