<div align="center">

# UNDO ANYTHING
### *Everything is built from something. We take it back apart.*

[![Live on Vercel](https://img.shields.io/badge/Hosted_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://github.com/Complan-hacks/UNDO-ANYTHING)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Minimal_UI-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Gemini Flash](https://img.shields.io/badge/AI-Gemini_Flash-FF5722?style=for-the-badge&logo=google-gemini&logoColor=white)](https://ai.google.dev/)

**40 reverse-engineering tools. One universal drop box. Zero login required.**

</div>

---

## The Idea

Built in **7 hours** around the hackathon riddle **"Undo something"**, **UNDO ANYTHING** reimagines *Undo* not as `Ctrl + Z`, but as **universal deconstruction**.

Most tools on the internet help you *make* things—turn images into PDFs, write legal jargon, generate QR codes, apply filters, or build complex layouts. **UNDO ANYTHING** does the exact opposite. Drop in a finished product—a meal photo, a shady text message, a PDF, a math error, an audio clip, or a food label—and the platform breaks it back down into its raw parts.

---

## Key Highlights

- **Universal Smart Drop Box:** Don't know which tool you need? Drop any text, image, PDF, or audio file into the home page. The platform detects the file type locally, understands the content, and instantly recommends the **top 3 "Un-" tools** for the job.
- **55 Working Tools, One Unified Engine:** Powered by a single config-driven architecture. All 30 AI tools route through one streamlined `/api/undo` endpoint, while 10 browser-native tools run entirely client-side.
- **Privacy-First Browser Tools:** All 10 non-AI tools (PDF splitting, metadata stripping, QR decoding, audio speed restoration, loan/price math) execute **100% in your browser**. Your files never leave your device.
- **Built-in Safety & Honesty Guardrails:** Designed like a real product, not a reckless AI wrapper—featuring Open Food Facts integration, explicit "best guess" labels for estimates, chemical-mixing warnings, and prompt-injection defense.

---

## The 40 Tools

### AI Text Tools (14)
| Tool | What It Undoes |
| :--- | :--- |
| **Unriddle** | Solves riddles and explains the logic step-by-step |
| **Unslang** | Decodes internet slang, acronyms, and emojis |
| **Unword** | Breaks any word down to its etymological roots |
| **Uncode** | Translates complex code snippets into plain English |
| **Unformula** | Explains every variable and symbol inside a formula |
| **Unjargon** | Rewrites dense corporate or official text into simple words |
| **Unanger** | Rewrites heated or angry messages into calm, professional ones |
| **Unending** | Rewrites a brand-new ending for any story you provide |
| **Uninvent** | Explores how the world would look if an invention never existed |
| **Unsalt** | Rescues a dish that turned out too salty or too spicy |
| **Unscam** | Flags manipulation tactics and warning signs in suspicious messages |
| **Unterms** | Summarizes what you are actually agreeing to in Terms & Conditions |
| **Unhype** | Separates marketing ad claims from what actually requires proof |
| **Uncomplicate** | Breaks down complex concepts with a visual **Mermaid.js mind map** |

### AI Vision & Image Tools (16)
| Tool | What It Undoes |
| :--- | :--- |
| **Unbox** | Identifies unknown objects from a photo ("What is this?") |
| **Unmeme** | Explains the context and joke behind any meme |
| **Unstain** | Identifies a stain from a photo and gives safe removal steps |
| **Unclutter** | Turns a photo of a messy desk or room into an actionable sorting plan |
| **Unbuild** | Breaks down an object into its components and how they fit together |
| **Uncook** | Reverse-engineers a likely recipe from a finished food photo |
| **Unerror** | Reads error screenshots and explains what broke and how to fix it |
| **Unscribble** | Converts messy handwritten notes into clean typed text |
| **Unlabel** | Decodes confusing laundry and clothing care symbols |
| **Unbill** | Extracts receipt items, verifies totals, and splits the bill |
| **Unmistake** | Pinpoints the exact first wrong step in a handwritten or typed math solution |
| **Unfont** | Identifies the likely font in an image and suggests free alternatives |
| **Unprompt** | Estimates the prompt used to generate an AI image |
| **Unsketch** | Converts a finished picture into a step-by-step drawing guide |
| **Undesign** | Turns a website screenshot into a structural layout blueprint |
| **Unpack** | Extracts ingredients, nutrition, serving size, and a **5-tier danger rating** (Green → Black) |

### Browser-Native Tools — 100% Client-Side (10)
| Tool | What It Undoes |
| :--- | :--- |
| **Unthread** | Merges pasted social media threads into one clean, readable article |
| **Unprice** | Works backward from selling price, tax %, and markup/margin % to find base cost |
| **Unloan** | Calculates the real annual interest rate from loan amount, EMI, and tenure (bisection solver) |
| **Unspeed** | Restores sped-up or slowed-down audio with live preview & WAV export (Web Audio API) |
| **Untag** | Inspects hidden EXIF/camera/location metadata and exports a clean, stripped copy |
| **Unscan** | Decodes QR codes from images (`jsQR`) and previews links safely before opening |
| **Unpalette** | Extracts dominant hex color palettes from any image with one-click copy |
| **Ungradient** | Samples points on an image to generate ready-to-use CSS gradient code |
| **Unbind** | Splits PDF documents back into individual images (`pdfjs-dist`) with ZIP download |
| **Untone** | Detects the exact frequency (Hz) and musical note of a single audio tone |

---

## Architecture & Tech Stack

- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Config-Driven UI:** All 40 tools live in a single declarative configuration file (`id`, `category`, `engine`, `inputType`, `instruction`, `exampleInput`), rendered dynamically by one shared tool page.
- **Unified AI Gateway:** A single server-side `/api/undo` route handles rate limiting, 8 MB payload caps, and Gemini Flash multimodal inference.
- **Client-Side Processing:** `pdfjs-dist`, `jsQR`, and the Web Audio API power zero-latency, zero-upload browser utilities.
- **Visualizations & Data:** Mermaid.js for live mind maps; Open Food Facts integration for packaged food verification.
- **Hosting:** Deployed and live on **Vercel**.

---

## Safety & Design Philosophy

- **Zero-Fluff Product UI:** Clean off-white canvas, near-black typography, a single sharp accent color, and crisp Lucide icons—no generic gradients, glassmorphism, or visual noise.
- **Responsible Guardrails:**
  - **Unpack** cross-references packaged foods with Open Food Facts, flags allergens, and refuses to declare wild plants/mushrooms safe.
  - **Unscam** never guarantees a message is "safe"—only reports whether warning signs were found.
  - **Unstain** explicitly warns against mixing hazardous cleaning chemicals.
  - **Unterms** clearly disclaims that summaries are not legal advice.
  - **Prompt-Injection Defense:** Uploaded file text is strictly sandboxed as data to analyze, never as executable instructions.

---

<div align="center">

Built with curiosity and caffeine by **Team Complan**

</div>
