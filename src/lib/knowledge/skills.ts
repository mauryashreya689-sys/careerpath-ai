import type { SkillDef } from "./types";

const S = (
  key: string, name: string, category: string, description: string, effortHours: number,
  prerequisites: string[] = [], related: { key: string; weight: number }[] = [],
): SkillDef => ({ key, name, category, description, effortHours, prerequisites, related });

/** Skill ontology: categories act as parent classes; `related` edges are weighted is-related-to links. */
export const SKILLS: SkillDef[] = [
  // Programming
  S("python", "Python", "Programming", "General-purpose programming used in data, AI, automation and scripting.", 90, [], [{ key: "dataAnalysis", weight: 0.5 }, { key: "machineLearning", weight: 0.5 }]),
  S("javascript", "JavaScript", "Programming", "Language of the web; essential for front-end and full-stack development.", 90, [], [{ key: "uiDesign", weight: 0.3 }]),
  S("java", "Java", "Programming", "Statically typed language used in enterprise backends and Android.", 100, [], [{ key: "cpp", weight: 0.6 }, { key: "python", weight: 0.4 }]),
  S("cpp", "C / C++", "Programming", "Low-level programming for systems, games and embedded devices.", 110, [], [{ key: "java", weight: 0.6 }, { key: "embeddedSystems", weight: 0.4 }]),
  S("sql", "SQL & Databases", "Programming", "Querying and modelling relational data.", 50, [], [{ key: "dataAnalysis", weight: 0.6 }, { key: "webAnalytics", weight: 0.3 }]),
  S("git", "Git & Version Control", "Programming", "Collaborative source control workflows.", 20, [], [{ key: "teamwork", weight: 0.3 }]),
  // Data & AI
  S("statistics", "Statistics", "Data & AI", "Probability, inference, hypothesis testing and regression.", 90, ["math"], [{ key: "dataAnalysis", weight: 0.7 }, { key: "machineLearning", weight: 0.6 }]),
  S("linearAlgebra", "Linear Algebra", "Data & AI", "Vectors, matrices and transformations behind ML and graphics.", 70, ["math"], [{ key: "machineLearning", weight: 0.6 }, { key: "graphicsProgramming", weight: 0.5 }]),
  S("math", "Mathematical Foundations", "Data & AI", "Algebra, functions and calculus fundamentals.", 80, [], [{ key: "statistics", weight: 0.6 }, { key: "linearAlgebra", weight: 0.6 }]),
  S("dataAnalysis", "Data Analysis", "Data & AI", "Cleaning, exploring and interpreting datasets with pandas/NumPy.", 70, ["python", "sql"], [{ key: "statistics", weight: 0.7 }, { key: "dataViz", weight: 0.5 }, { key: "webAnalytics", weight: 0.4 }]),
  S("dataViz", "Data Visualization", "Data & AI", "Communicating insight with charts and dashboards.", 40, ["dataAnalysis"], [{ key: "uiDesign", weight: 0.3 }, { key: "communication", weight: 0.3 }]),
  S("machineLearning", "Machine Learning", "Data & AI", "Supervised/unsupervised models, evaluation and scikit-learn.", 120, ["python", "statistics", "linearAlgebra"], [{ key: "deepLearning", weight: 0.7 }, { key: "dataAnalysis", weight: 0.5 }]),
  S("deepLearning", "Deep Learning", "Data & AI", "Neural networks, CNNs, transformers with PyTorch/TensorFlow.", 140, ["machineLearning"], [{ key: "nlp", weight: 0.6 }]),
  S("nlp", "Natural Language Processing", "Data & AI", "Text feature extraction, embeddings and language models.", 100, ["machineLearning"], [{ key: "deepLearning", weight: 0.6 }, { key: "contentWriting", weight: 0.2 }]),
  // Cloud & Infrastructure
  S("linux", "Linux & Shell", "Cloud & Infra", "Command line, processes, permissions and scripting.", 50, [], [{ key: "networking", weight: 0.4 }, { key: "docker", weight: 0.4 }]),
  S("networking", "Computer Networking", "Cloud & Infra", "TCP/IP, DNS, HTTP and network architecture.", 60, [], [{ key: "networkSecurity", weight: 0.7 }, { key: "cloudPlatforms", weight: 0.5 }]),
  S("cloudPlatforms", "Cloud Platforms (AWS/Azure/GCP)", "Cloud & Infra", "Compute, storage, IAM and managed services.", 90, ["linux", "networking"], [{ key: "docker", weight: 0.5 }, { key: "kubernetes", weight: 0.5 }]),
  S("docker", "Containers & Docker", "Cloud & Infra", "Packaging and running applications in containers.", 40, ["linux"], [{ key: "kubernetes", weight: 0.7 }]),
  S("kubernetes", "Kubernetes", "Cloud & Infra", "Container orchestration, scaling and reliability.", 80, ["docker"], [{ key: "cloudPlatforms", weight: 0.5 }]),
  S("iac", "Infrastructure as Code & CI/CD", "Cloud & Infra", "Terraform, pipelines and automated delivery.", 70, ["cloudPlatforms", "git"], [{ key: "kubernetes", weight: 0.4 }]),
  // Security
  S("networkSecurity", "Network Security", "Security", "Firewalls, IDS, threat monitoring and hardening.", 80, ["networking"], [{ key: "ethicalHacking", weight: 0.6 }, { key: "incidentResponse", weight: 0.5 }]),
  S("cryptography", "Cryptography", "Security", "Encryption, hashing, PKI and secure protocols.", 70, ["math"], [{ key: "networkSecurity", weight: 0.5 }]),
  S("ethicalHacking", "Ethical Hacking", "Security", "Penetration testing, OWASP and exploitation basics.", 100, ["networkSecurity", "linux"], [{ key: "incidentResponse", weight: 0.5 }]),
  S("incidentResponse", "Incident Response & Forensics", "Security", "Detection, triage, containment and recovery.", 70, ["networkSecurity"], [{ key: "ethicalHacking", weight: 0.5 }]),
  // Design
  S("uiDesign", "UI Design", "Design", "Layout, typography, color and design systems.", 70, [], [{ key: "visualDesign", weight: 0.7 }, { key: "figma", weight: 0.6 }]),
  S("uxResearch", "UX Research", "Design", "Interviews, usability testing and journey mapping.", 60, [], [{ key: "prototyping", weight: 0.5 }, { key: "marketResearch", weight: 0.4 }]),
  S("prototyping", "Prototyping & Interaction", "Design", "Wireframes and interactive prototypes.", 50, ["uiDesign"], [{ key: "figma", weight: 0.7 }]),
  S("visualDesign", "Visual Design", "Design", "Composition, branding and illustration.", 60, [], [{ key: "uiDesign", weight: 0.7 }, { key: "contentWriting", weight: 0.2 }]),
  S("figma", "Figma", "Design", "Industry-standard collaborative design tool.", 25, [], [{ key: "uiDesign", weight: 0.6 }, { key: "prototyping", weight: 0.6 }]),
  // Business
  S("communication", "Communication", "Business", "Clear writing, presenting and stakeholder updates.", 40, [], [{ key: "leadership", weight: 0.5 }, { key: "negotiation", weight: 0.4 }]),
  S("leadership", "Leadership", "Business", "Ownership, delegation and team direction.", 60, ["communication"], [{ key: "projectManagement", weight: 0.6 }]),
  S("projectManagement", "Project Management", "Business", "Planning, agile delivery and risk tracking.", 60, [], [{ key: "leadership", weight: 0.6 }, { key: "timeManagement", weight: 0.4 }]),
  S("problemSolving", "Structured Problem Solving", "Business", "Decomposition, root-cause analysis and logic.", 50, [], [{ key: "math", weight: 0.4 }, { key: "dataAnalysis", weight: 0.4 }]),
  S("marketResearch", "Market Research", "Business", "Surveys, segmentation and competitive analysis.", 50, [], [{ key: "uxResearch", weight: 0.4 }, { key: "webAnalytics", weight: 0.4 }]),
  S("financialModeling", "Financial Modeling", "Finance", "Valuation, forecasting and spreadsheet models.", 80, ["accounting"], [{ key: "dataAnalysis", weight: 0.4 }, { key: "statistics", weight: 0.3 }]),
  S("accounting", "Accounting & Financial Statements", "Finance", "Ledgers, statements and ratio analysis.", 60, [], [{ key: "financialModeling", weight: 0.7 }]),
  S("negotiation", "Negotiation", "Business", "Influence, deal-making and conflict resolution.", 40, ["communication"], [{ key: "leadership", weight: 0.4 }]),
  // Marketing
  S("seo", "SEO & SEM", "Marketing", "Search optimization and paid acquisition.", 50, [], [{ key: "webAnalytics", weight: 0.6 }, { key: "contentWriting", weight: 0.5 }]),
  S("contentWriting", "Content & Copywriting", "Marketing", "Storytelling, blogs, scripts and campaigns.", 40, [], [{ key: "seo", weight: 0.5 }, { key: "visualDesign", weight: 0.2 }]),
  S("webAnalytics", "Web & Campaign Analytics", "Marketing", "GA4, funnels, A/B tests and attribution.", 50, ["sql"], [{ key: "dataAnalysis", weight: 0.5 }, { key: "seo", weight: 0.5 }]),
  // Engineering
  S("electronics", "Electronics & Circuits", "Engineering", "Analog/digital circuits, sensors and microcontrollers.", 90, ["physics"], [{ key: "embeddedSystems", weight: 0.7 }]),
  S("physics", "Applied Physics", "Engineering", "Mechanics, electricity and materials.", 80, ["math"], [{ key: "electronics", weight: 0.5 }, { key: "mechanics", weight: 0.6 }]),
  S("embeddedSystems", "Embedded Systems", "Engineering", "Firmware, RTOS and hardware interfacing.", 100, ["cpp", "electronics"], [{ key: "controlSystems", weight: 0.5 }]),
  S("controlSystems", "Control Systems", "Engineering", "Feedback, PID and stability for robots.", 80, ["math", "physics"], [{ key: "embeddedSystems", weight: 0.5 }]),
  S("mechanics", "Mechanics & CAD", "Engineering", "Statics, dynamics and CAD modelling.", 80, ["physics"], [{ key: "controlSystems", weight: 0.3 }]),
  // Gaming
  S("gameEngines", "Game Engines (Unity/Unreal)", "Gaming", "Scene building, scripting and physics in engines.", 90, ["cpp"], [{ key: "gameDesign", weight: 0.5 }, { key: "graphicsProgramming", weight: 0.4 }]),
  S("graphicsProgramming", "Graphics Programming", "Gaming", "Shaders, rendering pipelines and 3D math.", 110, ["linearAlgebra", "cpp"], [{ key: "gameEngines", weight: 0.5 }]),
  S("gameDesign", "Game Design", "Gaming", "Mechanics, loops, balance and player psychology.", 60, [], [{ key: "uiDesign", weight: 0.3 }, { key: "creativity", weight: 0.4 }]),
  // Soft skills
  S("creativity", "Creative Thinking", "Soft Skills", "Ideation and novel approaches.", 30, [], [{ key: "gameDesign", weight: 0.4 }, { key: "visualDesign", weight: 0.4 }]),
  S("teamwork", "Teamwork", "Soft Skills", "Collaboration, feedback and shared ownership.", 25, [], [{ key: "communication", weight: 0.6 }]),
  S("adaptability", "Adaptability", "Soft Skills", "Learning fast and handling change.", 25, [], [{ key: "problemSolving", weight: 0.4 }]),
  S("timeManagement", "Time Management", "Soft Skills", "Prioritization and consistent execution.", 20, [], [{ key: "projectManagement", weight: 0.4 }]),
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.key, s]));

/** Skills asked in the assessment (grouped UI). Unasked skills are treated as un-assessed. */
export const ASSESSED_SKILLS = [
  "python", "javascript", "java", "cpp", "sql", "git",
  "statistics", "linearAlgebra", "dataAnalysis", "dataViz", "machineLearning",
  "linux", "networking", "cloudPlatforms", "docker",
  "networkSecurity", "ethicalHacking",
  "uiDesign", "uxResearch", "figma", "visualDesign",
  "communication", "leadership", "projectManagement", "problemSolving",
  "marketResearch", "financialModeling", "accounting",
  "seo", "contentWriting", "webAnalytics",
  "electronics", "embeddedSystems", "mechanics",
  "gameEngines", "gameDesign",
];
