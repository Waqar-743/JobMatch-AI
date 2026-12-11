"""Skill dictionary used for deterministic, explainable CV <-> job matching.

Each canonical skill maps to the aliases that should count as that skill.
Matching is case-insensitive and respects word boundaries, so e.g. "React.js"
counts as "React" but "reactive" does not.
"""
import re
from functools import lru_cache
from typing import Dict, List, Set

SKILLS: Dict[str, List[str]] = {
    # Programming languages
    "Python": ["python", "python3"],
    "JavaScript": ["javascript", "js", "ecmascript", "es6"],
    "TypeScript": ["typescript", "ts"],
    "Java": ["java"],
    "Kotlin": ["kotlin"],
    "Swift": ["swift"],
    "Objective-C": ["objective-c", "objective c"],
    "C++": ["c++", "cpp"],
    "C#": ["c#", "csharp", "c sharp"],
    "Go": ["golang", "go lang"],
    "Rust": ["rust"],
    "Ruby": ["ruby"],
    "PHP": ["php"],
    "Scala": ["scala"],
    "Dart": ["dart"],
    "R": ["r programming", "rstudio", "r language"],
    "MATLAB": ["matlab"],
    "Perl": ["perl"],
    "Elixir": ["elixir"],
    "Haskell": ["haskell"],
    "Lua": ["lua"],
    "Solidity": ["solidity"],
    "Bash": ["bash", "shell scripting", "shell script"],
    "PowerShell": ["powershell"],
    "SQL": ["sql"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3"],
    "Assembly": ["assembly language"],
    # Frontend
    "React": ["react", "react.js", "reactjs"],
    "React Native": ["react native"],
    "Next.js": ["next.js", "nextjs"],
    "Vue.js": ["vue", "vue.js", "vuejs"],
    "Nuxt": ["nuxt", "nuxt.js"],
    "Angular": ["angular", "angularjs"],
    "Svelte": ["svelte", "sveltekit"],
    "Redux": ["redux"],
    "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"],
    "Sass": ["sass", "scss"],
    "Bootstrap": ["bootstrap"],
    "jQuery": ["jquery"],
    "Webpack": ["webpack"],
    "Vite": ["vite"],
    "Flutter": ["flutter"],
    "Jetpack Compose": ["jetpack compose"],
    "SwiftUI": ["swiftui"],
    "Android": ["android", "android sdk"],
    "iOS": ["ios"],
    "Three.js": ["three.js", "threejs"],
    "WebGL": ["webgl"],
    "Figma": ["figma"],
    # Backend
    "Node.js": ["node.js", "nodejs", "node"],
    "Express": ["express.js", "expressjs"],
    "NestJS": ["nestjs", "nest.js"],
    "Django": ["django"],
    "Flask": ["flask"],
    "FastAPI": ["fastapi"],
    "Spring": ["spring boot", "springboot", "spring framework"],
    "Ruby on Rails": ["rails", "ruby on rails"],
    "Laravel": ["laravel"],
    ".NET": [".net", "dotnet", "asp.net", ".net core"],
    "GraphQL": ["graphql"],
    "REST APIs": ["restful", "rest api", "rest apis", "restful api", "restful apis"],
    "gRPC": ["grpc"],
    "Microservices": ["microservices", "microservice"],
    "WebSockets": ["websocket", "websockets"],
    "OAuth": ["oauth", "oauth2"],
    # Data & databases
    "PostgreSQL": ["postgresql", "postgres"],
    "MySQL": ["mysql"],
    "SQLite": ["sqlite"],
    "SQL Server": ["sql server", "mssql"],
    "Oracle": ["oracle"],
    "MongoDB": ["mongodb", "mongo"],
    "Redis": ["redis"],
    "Elasticsearch": ["elasticsearch", "elastic search", "opensearch"],
    "Cassandra": ["cassandra"],
    "DynamoDB": ["dynamodb"],
    "Firebase": ["firebase", "firestore"],
    "Supabase": ["supabase"],
    "Snowflake": ["snowflake"],
    "BigQuery": ["bigquery"],
    "Redshift": ["redshift"],
    "Databricks": ["databricks"],
    "Apache Spark": ["spark", "pyspark", "apache spark"],
    "Hadoop": ["hadoop"],
    "Kafka": ["kafka"],
    "RabbitMQ": ["rabbitmq"],
    "Airflow": ["airflow"],
    "dbt": ["dbt"],
    "ETL": ["etl", "elt", "data pipelines", "data pipeline"],
    "Data Warehousing": ["data warehouse", "data warehousing"],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "SQLAlchemy": ["sqlalchemy"],
    "Prisma": ["prisma"],
    # AI / ML
    "Machine Learning": ["machine learning", "ml"],
    "Deep Learning": ["deep learning"],
    "NLP": ["nlp", "natural language processing"],
    "Computer Vision": ["computer vision", "opencv"],
    "LLMs": ["llm", "llms", "large language models", "large language model"],
    "Generative AI": ["generative ai", "genai", "gen ai"],
    "Prompt Engineering": ["prompt engineering"],
    "RAG": ["rag", "retrieval augmented generation", "retrieval-augmented generation"],
    "LangChain": ["langchain"],
    "LlamaIndex": ["llamaindex", "llama index"],
    "CrewAI": ["crewai"],
    "Hugging Face": ["hugging face", "huggingface", "transformers"],
    "PyTorch": ["pytorch", "torch"],
    "TensorFlow": ["tensorflow"],
    "Keras": ["keras"],
    "scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "XGBoost": ["xgboost"],
    "MLOps": ["mlops"],
    "Vector Databases": ["vector database", "vector databases", "pinecone", "weaviate", "qdrant", "chroma", "pgvector"],
    "Statistics": ["statistics", "statistical analysis"],
    "Data Analysis": ["data analysis", "data analytics"],
    "Data Visualization": ["data visualization", "data visualisation"],
    "Tableau": ["tableau"],
    "Power BI": ["power bi", "powerbi"],
    "Looker": ["looker"],
    "Excel": ["excel", "microsoft excel", "spreadsheets"],
    "Jupyter": ["jupyter"],
    # Cloud & DevOps
    "AWS": ["aws", "amazon web services", "ec2", "s3", "lambda"],
    "Azure": ["azure", "microsoft azure"],
    "GCP": ["gcp", "google cloud", "google cloud platform"],
    "Docker": ["docker", "containers", "containerization"],
    "Kubernetes": ["kubernetes", "k8s"],
    "Terraform": ["terraform"],
    "Ansible": ["ansible"],
    "CI/CD": ["ci/cd", "ci cd", "continuous integration", "continuous delivery", "continuous deployment"],
    "GitHub Actions": ["github actions"],
    "Jenkins": ["jenkins"],
    "GitLab CI": ["gitlab ci", "gitlab"],
    "Git": ["git", "github", "version control"],
    "Linux": ["linux", "unix"],
    "Nginx": ["nginx"],
    "Serverless": ["serverless"],
    "Prometheus": ["prometheus"],
    "Grafana": ["grafana"],
    "Datadog": ["datadog"],
    "Observability": ["observability", "monitoring"],
    "SRE": ["sre", "site reliability"],
    "Networking": ["networking", "tcp/ip", "dns"],
    "Cybersecurity": ["cybersecurity", "cyber security", "information security", "infosec"],
    "Penetration Testing": ["penetration testing", "pentesting", "pen testing"],
    "SIEM": ["siem", "splunk"],
    # Practices & testing
    "Agile": ["agile"],
    "Scrum": ["scrum"],
    "Kanban": ["kanban"],
    "Jira": ["jira"],
    "TDD": ["tdd", "test-driven development", "test driven development"],
    "Unit Testing": ["unit testing", "unit tests", "pytest", "jest", "junit", "vitest", "mocha"],
    "End-to-End Testing": ["e2e", "end-to-end testing", "cypress", "playwright", "selenium"],
    "QA": ["qa", "quality assurance", "manual testing", "test automation"],
    "System Design": ["system design", "distributed systems", "scalability"],
    "Data Structures & Algorithms": ["data structures", "algorithms"],
    "OOP": ["oop", "object-oriented", "object oriented"],
    "Design Patterns": ["design patterns"],
    "Accessibility": ["accessibility", "wcag", "a11y"],
    "SEO": ["seo", "search engine optimization"],
    "UI/UX Design": ["ui/ux", "ux design", "ui design", "user experience", "user interface design"],
    "Blockchain": ["blockchain", "web3", "smart contracts"],
    "Embedded Systems": ["embedded systems", "embedded", "firmware", "microcontrollers"],
    "IoT": ["iot", "internet of things"],
    "Game Development": ["game development", "unity", "unreal engine"],
    # Business & general
    "Project Management": ["project management", "pmp"],
    "Product Management": ["product management", "product manager", "roadmap"],
    "Stakeholder Management": ["stakeholder management", "stakeholders"],
    "Communication": ["communication skills", "communication"],
    "Leadership": ["leadership", "team lead", "mentoring", "mentorship"],
    "Problem Solving": ["problem solving", "problem-solving"],
    "Teamwork": ["teamwork", "cross-functional"],
    "Customer Service": ["customer service", "customer support"],
    "Sales": ["sales", "business development", "b2b sales"],
    "CRM": ["crm", "salesforce", "hubspot"],
    "Digital Marketing": ["digital marketing", "online marketing"],
    "Content Writing": ["content writing", "copywriting", "content creation"],
    "Social Media": ["social media", "social media marketing"],
    "Google Analytics": ["google analytics", "ga4"],
    "Accounting": ["accounting", "bookkeeping"],
    "Financial Analysis": ["financial analysis", "financial modeling", "financial modelling"],
    "QuickBooks": ["quickbooks"],
    "SAP": ["sap"],
    "ERP": ["erp"],
    "Human Resources": ["human resources", "hr", "recruiting", "recruitment", "talent acquisition"],
    "Operations": ["operations management", "supply chain", "logistics"],
    "Research": ["research"],
    "Technical Writing": ["technical writing", "documentation"],
    "Microsoft Office": ["microsoft office", "ms office", "microsoft word", "ms word", "powerpoint"],
    "Graphic Design": ["graphic design", "photoshop", "illustrator", "adobe creative suite", "canva"],
    "Video Editing": ["video editing", "premiere pro", "after effects", "final cut"],
    "AutoCAD": ["autocad", "cad"],
    "English": ["english"],
    "German": ["german", "deutsch"],
    "French": ["french"],
    "Spanish": ["spanish"],
    "Arabic": ["arabic"],
    "Urdu": ["urdu"],
}


def _alias_pattern(alias: str) -> str:
    # Word-ish boundaries that also work for aliases like "c++", "c#", ".net".
    return r"(?<![a-z0-9+#])" + re.escape(alias) + r"(?![a-z0-9+#])"


@lru_cache(maxsize=1)
def _compiled() -> Dict[str, re.Pattern]:
    return {
        skill: re.compile("|".join(_alias_pattern(a) for a in sorted(aliases, key=len, reverse=True)))
        for skill, aliases in SKILLS.items()
    }


def extract_skills(text: str) -> Set[str]:
    """Return the canonical skills mentioned in ``text``."""
    lowered = (text or "").lower()
    return {skill for skill, pattern in _compiled().items() if pattern.search(lowered)}


def find_skill_evidence(text: str, skill: str, width: int = 60) -> str:
    """Return a short snippet of ``text`` around the first mention of ``skill``."""
    pattern = _compiled().get(skill)
    if not pattern or not text:
        return ""
    m = pattern.search(text.lower())
    if not m:
        return ""
    start, end = max(0, m.start() - width), min(len(text), m.end() + width)
    snippet = " ".join(text[start:end].split())
    return ("…" if start > 0 else "") + snippet + ("…" if end < len(text) else "")
