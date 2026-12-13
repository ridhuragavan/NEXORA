
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// ============================================
// GEMINI AI ANALYSIS WITH RETRY
// ============================================

export async function analyzeWithGemini(prompt) {
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return response.text;
    } catch (error) {
      const errorMessage = error?.message || String(error);
      const errorStatus = error?.status || error?.code;

      console.error(
        `Gemini attempt ${attempt}/${maxAttempts} failed:`,
        errorMessage
      );

      const isTemporaryError =
        errorStatus === 503 ||
        errorStatus === 429 ||
        errorStatus === 500 ||
        errorMessage.includes("503") ||
        errorMessage.includes("429") ||
        errorMessage.includes("500") ||
        errorMessage.includes("UNAVAILABLE") ||
        errorMessage.includes("high demand") ||
        errorMessage.includes("RESOURCE_EXHAUSTED");

      if (!isTemporaryError || attempt === maxAttempts) {
        throw new Error(
          isTemporaryError
            ? "Gemini AI is temporarily overloaded. Please try again later."
            : errorMessage
        );
      }

      const delay = attempt * 2000;

      console.log(
        `Retrying Gemini in ${delay / 1000} seconds...`
      );

      await new Promise((resolve) =>
        setTimeout(resolve, delay)
      );
    }
  }

  throw new Error("Gemini AI request failed.");
}

// ============================================
// HELPER: PARSE GEMINI JSON
// ============================================

function parseGeminiJSON(rawResponse) {
  const cleanedResponse = rawResponse
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  return JSON.parse(cleanedResponse);
}

// ============================================
// AI REQUEST ANALYSIS
// ============================================

export async function analyzeRequestWithGemini(request) {
  const prompt = `
You are Nexora AI, an intelligent customer support request analyzer.

Analyze the customer request below and return ONLY valid JSON.
Do not include markdown, code fences, or explanations outside JSON.

CUSTOMER REQUEST:
Requester: ${request.requester}
Email: ${request.email}
Subject: ${request.subject}
Message: ${request.message}

Return this exact JSON structure:

{
  "summary": "Short summary of the customer's request",
  "classification": "Customer Complaint, Billing, Technical Support, General Inquiry, or Other",
  "urgency": "Low, Medium, or High",
  "confidence": 0,
  "customer": {
    "name": "",
    "email": "",
    "company": "",
    "phone": "",
    "accountNumber": "",
    "referenceLabel": "",
    "referenceId": ""
  },
  "suggestedResponse": "Professional reply to the customer"
}

Rules:
- Confidence must be a number from 0 to 100.
- Use only information explicitly provided in the request.
- Do not invent customer details, phone numbers, account numbers, or company names.
- If information is missing, return an empty string for that field.
- Urgency should be High for severe or time-critical issues,
  Medium for issues requiring attention, and Low for routine requests.
- Summary must be concise and easy to understand.
- Suggested response must be polite, professional, and relevant.
- Respond with valid JSON only.
`;

  const rawResponse = await analyzeWithGemini(prompt);

  try {
    return parseGeminiJSON(rawResponse);
  } catch (error) {
    console.error(
      "Failed to parse Gemini JSON response:",
      error.message
    );

    throw new Error(
      "Gemini returned an invalid analysis format."
    );
  }
}

// ============================================
// AI PROJECT DAILY TASK GENERATION
// ============================================

export async function generateProjectDailyTasks(project) {
  const {
    project_name,
    description,
    start_date,
    deadline,
  } = project;

  if (!project_name?.trim() || !start_date || !deadline) {
    throw new Error(
      "Project name, start date and deadline are required."
    );
  }

  // Calculate project duration using UTC dates
  const start = new Date(`${start_date}T00:00:00.000Z`);
  const end = new Date(`${deadline}T00:00:00.000Z`);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end < start
  ) {
    throw new Error("Invalid project start date or deadline.");
  }

  const totalDays =
    Math.floor((end - start) / 86400000) + 1;

  if (totalDays > 365) {
    throw new Error(
      "Project duration cannot exceed 365 days."
    );
  }

  const prompt = `
You are Nexora AI, an expert project manager and task planning assistant.

Your responsibility is to analyze a project and create a realistic,
well-organized daily task plan that an employee can complete before the deadline.

PROJECT DETAILS:
Project Name: ${project_name}
Description: ${description || "No additional description provided"}
Start Date: ${start_date}
Deadline: ${deadline}
Total Duration: ${totalDays} calendar days

YOUR TASK:
1. Understand the actual work required by analyzing the project name and description.
2. Identify the major work areas and break them into small, actionable tasks.
3. Decide the appropriate number of tasks based on project complexity.
4. Distribute tasks logically across the available project days.
5. Make sure the workload is realistic for one employee.
6. Arrange tasks in the correct execution order.

TASK PLANNING RULES:

- Generate at least one actionable task for every project day.
- You may generate multiple tasks on a day if the workload requires it.
- Do not generate unnecessary or repetitive tasks just to increase task count.
- Simple projects should have fewer, simpler tasks.
- Complex projects should have more detailed tasks.
- Every task must contribute directly to completing the project.
- Each task must have a clear title and detailed description.
- Avoid vague tasks such as "Work on project" or "Continue development".
- Day 1 must start on ${start_date}.
- Day ${totalDays} must be the final project day (${deadline}).
- Never assign a task outside the project duration.
- The final day should include testing, review, final fixes or delivery where relevant.
- Consider dependencies: a task should not be scheduled before its prerequisite work.
- Prioritize important work when the deadline is short.
- Do not assume technologies, tools or requirements that are not mentioned.
- Do not include employee names or employee IDs.

PRIORITY:
Use only:
- low
- medium
- high
- urgent

Return ONLY valid JSON in this exact structure:

{
  "tasks": [
    {
      "day_number": 1,
      "title": "Clear task title",
      "description": "Detailed explanation of what the employee must complete",
      "priority": "high"
    }
  ]
}

IMPORTANT:
- day_number must be an integer from 1 to ${totalDays}.
- Every project day from Day 1 to Day ${totalDays} must have at least one task.
- Task count must depend on project complexity, not just project duration.
- Return valid JSON only.
- Do not include markdown, code fences or explanations.
`;

  const rawResponse = await analyzeWithGemini(prompt);

  try {
    const parsed = parseGeminiJSON(rawResponse);

    if (!Array.isArray(parsed.tasks) || parsed.tasks.length === 0) {
      throw new Error("Gemini did not return a valid tasks array.");
    }

    if (parsed.tasks.length > 100) {
      throw new Error("Gemini generated too many tasks.");
    }

    const validPriorities = [
      "low",
      "medium",
      "high",
      "urgent",
    ];

    const tasks = parsed.tasks.map((task) => {
      const dayNumber = Number(task.day_number);
      const title = String(task.title || "").trim();
      const taskDescription = String(task.description || "").trim();
      const priority = String(task.priority || "medium").toLowerCase();

      if (
        !Number.isInteger(dayNumber) ||
        dayNumber < 1 ||
        dayNumber > totalDays
      ) {
        throw new Error(
          "Gemini generated a task with an invalid day number."
        );
      }

      if (!title || !taskDescription) {
        throw new Error(
          "A generated task is missing its title or description."
        );
      }

      return {
        day_number: dayNumber,
        title,
        description: taskDescription,
        priority: validPriorities.includes(priority)
          ? priority
          : "medium",
      };
    });

    // Ensure every project day has at least one task
    for (let day = 1; day <= totalDays; day++) {
      const hasTasks = tasks.some(
        (task) => task.day_number === day
      );

      if (!hasTasks) {
        throw new Error(
          `Gemini did not generate tasks for Day ${day}. Please try again.`
        );
      }
    }

    return tasks.sort(
      (a, b) => a.day_number - b.day_number
    );
  } catch (error) {
    console.error(
      "Project task generation failed:",
      error.message
    );

    throw new Error(
      error.message || "Gemini returned an invalid project task format."
    );
  }
}
