import os
from dotenv import load_dotenv
from crewai_tools import SerperDevTool

load_dotenv()

serper_api_key = os.getenv("SERPER_API_KEY")
if not serper_api_key:
    serper_api_key = "3e5320527f7e5287c6d38b352452deaa6b042a59"

print(f"Using Serper API Key: {serper_api_key[:5]}...{serper_api_key[-5:]}")

search_tool = SerperDevTool(api_key=serper_api_key)

try:
    results = search_tool._run(search_query="Python Developer jobs in USA")
    print("\n--- Search Results ---")
    print(results)
    print("----------------------")
    if not results or "No results" in str(results):
        print("RESULT: FAILURE (No jobs found)")
    else:
        print("RESULT: SUCCESS")
except Exception as e:
    print(f"ERROR: {e}")
