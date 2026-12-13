import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { supabase, supabaseAdmin } from "./supabase.js";
import {
  analyzeWithGemini,
  analyzeRequestWithGemini,
   generateProjectDailyTasks,
} from "./gemini.js";
import {
  sendCustomerEmail,
  sendEmployeeOnboardingEmail,
  sendEmployeeEmailChangedEmail,
   sendOfferLetterEmail,
} from "./email.js";

import PDFDocument from "pdfkit";

dotenv.config();



const app = express();
const PORT = process.env.PORT || 5000;

// ================= MIDDLEWARE =================

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// ================= ADMIN AUTHENTICATION =================

async function verifyAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session.",
      });
    }

    const configuredAdminEmail = process.env.ADMIN_EMAIL
      ?.trim()
      .toLowerCase();

    const loggedInEmail = data.user.email
      ?.trim()
      .toLowerCase();

    if (
      !configuredAdminEmail ||
      !loggedInEmail ||
      loggedInEmail !== configuredAdminEmail
    ) {
      return res.status(403).json({
        success: false,
        message: "Admin access denied.",
      });
    }

    req.adminUser = data.user;
    next();
  } catch (error) {
    console.error("Admin authentication error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Admin verification failed.",
    });
  }
}

// ================= ROOT & HEALTH =================

app.get("/", (req, res) => {
  res.json({
    message: "FlowPilot AI Backend is running 🚀",
    status: "healthy",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "FlowPilot AI API",
    status: "online",
    timestamp: new Date().toISOString(),
  });
});

// ================= AI TEST =================

app.get("/api/ai-test", async (req, res) => {
  try {
    const aiResponse = await analyzeWithGemini(
      "Reply with a short greeting confirming FlowPilot AI is working."
    );

    res.json({ success: true, aiResponse });
  } catch (error) {
    console.error("AI test error:", error.message);

    res.status(500).json({
      success: false,
      message: "Gemini AI test failed.",
      error: error.message,
    });
  }
});

// ================= WORKFLOW APIs =================

// 1. Fetch workflows
app.get("/api/workflows", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("workflows")
      .select("*")
      .order("name", { ascending: true });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error("Workflow fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch workflows.",
      error: error.message,
    });
  }
});

// 2. Enable / disable workflow
app.patch("/api/workflows/:id", async (req, res) => {
  const { id } = req.params;
  const { enabled } = req.body;

  if (typeof enabled !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "enabled must be true or false.",
    });
  }

  try {
    const { data, error } = await supabase
      .from("workflows")
      .update({
        enabled,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      message: `Workflow ${enabled ? "enabled" : "paused"} successfully.`,
      data,
    });
  } catch (error) {
    console.error("Workflow update error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update workflows.",
      error: error.message,
    });
  }
});

// 3. Fetch workflow execution logs
app.get("/api/workflow-logs", async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(Number(req.query.limit) || 50, 1),
      100
    );

    const { data, error } = await supabase
      .from("workflow_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error("Workflow logs fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch workflow logs.",
      error: error.message,
    });
  }
});

// 4. Manual workflow test
app.post("/api/workflows/:id/run", async (req, res) => {
  const { id } = req.params;
  const startTime = Date.now();

  try {
    const { data: workflow, error: workflowError } =
      await supabase
        .from("workflows")
        .select("*")
        .eq("id", id)
        .single();

    if (workflowError || !workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found.",
      });
    }

    let status = "success";
    let requestId = null;
    let detail = "";
    let trigger = "Manual test run";

    if (workflow.id === "wf-email-classification") {
      const { data: latestRequest, error: requestError } =
        await supabase
          .from("requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

      if (requestError) throw requestError;

      if (!latestRequest) {
        status = "failed";
        detail =
          "No customer requests available to test classification.";
      } else {
        requestId = latestRequest.request_id;
        trigger = `Manual AI test – ${requestId}`;

        const aiResult = await analyzeRequestWithGemini({
          requester: latestRequest.requester,
          email: latestRequest.email,
          subject: latestRequest.subject,
          message: latestRequest.message,
        });

        detail =
          `AI test successful. Classification: ${aiResult.classification}. ` +
          `Urgency: ${aiResult.urgency}. ` +
          `Confidence: ${aiResult.confidence}%. ` +
          "Test only; original request was not modified.";
      }
    } else {
      detail =
        "Manual dry-run completed. Workflow configuration checked; " +
        "no external integrations or customer data were modified.";
    }

    const processingTime = Date.now() - startTime;

    const { data: log, error: logError } = await supabase
      .from("workflow_logs")
      .insert({
        workflow_id: workflow.id,
        workflow_name: workflow.name,
        trigger,
        status,
        processing_time_ms: processingTime,
        detail,
        request_id: requestId,
      })
      .select()
      .single();

    if (logError) throw logError;

    res.json({
      success: status === "success",
      message:
        status === "success"
          ? "Workflow test completed."
          : "Workflow test failed.",
      data: log,
    });
  } catch (error) {
    console.error("Workflow test error:", error.message);

    try {
      const { data: workflow } = await supabase
        .from("workflows")
        .select("id, name")
        .eq("id", id)
        .single();

      if (workflow) {
        await supabase.from("workflow_logs").insert({
          workflow_id: workflow.id,
          workflow_name: workflow.name,
          trigger: "Manual test run",
          status: "failed",
          processing_time_ms: Date.now() - startTime,
          detail: error.message,
          request_id: null,
        });
      }
    } catch (logError) {
      console.error(
        "Failed to save workflow error log:",
        logError.message
      );
    }

    res.status(500).json({
      success: false,
      message: "Workflow test run failed.",
      error: error.message,
    });
  }
});

// ================= SETTINGS APIs =================

// 1. Fetch settings
app.get("/api/settings", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("settings")
      .eq("id", "workspace")
      .maybeSingle();

    if (error) throw error;

    res.json({
      success: true,
      settings: data?.settings || {},
    });
  } catch (error) {
    console.error("Settings fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to load settings.",
      error: error.message,
    });
  }
});

// 2. Save settings
app.put("/api/settings", async (req, res) => {
  try {
    const settings = req.body;

    if (
      !settings ||
      typeof settings !== "object" ||
      Array.isArray(settings)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid settings data.",
      });
    }

    const { data, error } = await supabase
      .from("app_settings")
      .upsert(
        {
          id: "workspace",
          settings,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select("settings")
      .single();

    if (error) throw error;

    res.json({
      success: true,
      message: "Settings saved successfully.",
      settings: data.settings,
    });
  } catch (error) {
    console.error("Settings save error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to save settings.",
      error: error.message,
    });
  }
});

// ================= AI AUTOMATION HELPER =================

function isAiAutomationEnabled(settings) {
  if (!settings || typeof settings !== "object") {
    return null;
  }

  if (
    settings.ai &&
    typeof settings.ai.autoClassify === "boolean"
  ) {
    return settings.ai.autoClassify;
  }

  const possibleToggleKeys = [
    "aiAutomation",
    "aiAutomationEnabled",
    "automationEnabled",
    "autoAnalyze",
    "autoAnalysis",
    "autoAnalyzeRequests",
    "aiEnabled",
    "enabled",
  ];

  if (settings.ai && typeof settings.ai === "object") {
    for (const key of possibleToggleKeys) {
      if (typeof settings.ai[key] === "boolean") {
        return settings.ai[key];
      }
    }
  }

  for (const key of possibleToggleKeys) {
    if (typeof settings[key] === "boolean") {
      return settings[key];
    }
  }

  return null;
}

// ================= REQUEST APIs =================

// 1. Fetch all requests
// ================= REQUEST APIs =================

// 1. Fetch all requests
app.get("/api/requests", async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error("Request fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch requests.",
      error: error.message,
    });
  }
});

// 2. Fetch request status history
app.get("/api/requests/:id/history", async (req, res) => {
  const { id } = req.params;

  try {
    const { data, error } = await supabaseAdmin
      .from("request_status_history")
      .select("*")
      .eq("request_id", id)
      .order("changed_at", { ascending: true });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error("Request history error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch request history.",
      error: error.message,
    });
  }
});

// 3. Update request status
app.patch("/api/requests/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowedStatuses = ["Pending", "Processing", "Resolved"];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid status.",
      allowedStatuses,
    });
  }

  try {
    const { data: existingRequest, error: fetchError } =
      await supabaseAdmin
        .from("requests")
        .select("*")
        .eq("request_id", id)
        .single();

    if (fetchError) throw fetchError;

    const oldStatus = existingRequest.status;

    const { data, error } = await supabaseAdmin
      .from("requests")
      .update({ status })
      .eq("request_id", id)
      .select()
      .single();

    if (error) throw error;

    if (oldStatus !== status) {
      const { error: historyError } =
        await supabaseAdmin
          .from("request_status_history")
          .insert({
            request_id: id,
            old_status: oldStatus,
            new_status: status,
          });

      if (historyError) {
        console.error(
          "Status history insert error:",
          historyError.message
        );
      }
    }

    res.json({
      success: true,
      message: "Request status updated successfully.",
      data,
    });
  } catch (error) {
    console.error("Status update error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update request status.",
      error: error.message,
    });
  }
});

// 4. Send customer email
app.post("/api/requests/:id/send-email", async (req, res) => {
  const { id } = req.params;
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({
      success: false,
      message: "Email message cannot be empty.",
    });
  }

  try {
    const { data: request, error: requestError } =
      await supabaseAdmin
        .from("requests")
        .select("*")
        .eq("request_id", id)
        .single();

    if (requestError) throw requestError;

    const emailResult = await sendCustomerEmail({
      to: request.email,
      subject: `Re: ${request.subject}`,
      message: message.trim(),
    });

    const { data: updatedRequest, error: updateError } =
      await supabaseAdmin
        .from("requests")
        .update({ status: "Resolved" })
        .eq("request_id", id)
        .select()
        .single();

    if (updateError) throw updateError;

    if (request.status !== "Resolved") {
      const { error: historyError } =
        await supabaseAdmin
          .from("request_status_history")
          .insert({
            request_id: id,
            old_status: request.status,
            new_status: "Resolved",
          });

      if (historyError) {
        console.error(
          "Email status history error:",
          historyError.message
        );
      }
    }

    res.json({
      success: true,
      emailSent: true,
      statusUpdated: true,
      message: "Email sent successfully and request resolved.",
      emailId: emailResult?.messageId || null,
      data: updatedRequest,
    });
  } catch (error) {
    console.error("Send email error:", error.message);

    res.status(500).json({
      success: false,
      emailSent: false,
      message: "Failed to send customer email.",
      error: error.message,
    });
  }
});

// 5. Create request + AI analysis based on Settings
app.post("/api/requests", async (req, res) => {
  const { requester, email, subject, message } = req.body || {};

  if (!requester || !email || !subject || !message) {
    return res.status(400).json({
      success: false,
      message: "Requester, email, subject and message are required.",
    });
  }

  const requestId = `REQ-${Date.now()}`;

  try {
    // Save initial request using Admin client (bypasses RLS)
    const { data: savedRequest, error: insertError } =
      await supabaseAdmin
        .from("requests")
        .insert({
          request_id: requestId,
          requester,
          email,
          subject,
          message,
          category: "Customer Complaint",
          priority: "Low",
          status: "Pending",
        })
        .select()
        .single();

    if (insertError) throw insertError;

    // Read AI setting
    let aiAutomationEnabled = null;

    try {
      const { data: settingsData, error: settingsError } =
        await supabaseAdmin
          .from("app_settings")
          .select("settings")
          .eq("id", "workspace")
          .maybeSingle();

      if (settingsError) throw settingsError;

      aiAutomationEnabled = isAiAutomationEnabled(
        settingsData?.settings
      );
    } catch (settingsError) {
      console.error(
        "AI Automation settings error:",
        settingsError.message
      );

      aiAutomationEnabled = false;
    }

    // Skip AI if disabled or unknown
    if (aiAutomationEnabled !== true) {
      return res.status(201).json({
        success: true,
        message:
          aiAutomationEnabled === false
            ? "Request saved. AI Automation is disabled."
            : "Request saved. AI analysis skipped because the AI Automation setting could not be verified.",
        aiProcessed: false,
        aiSkipped: true,
        data: savedRequest,
      });
    }

    // Run AI analysis
    let aiProcessed = false;
    let aiError = null;

    try {
      const aiAnalysis = await analyzeRequestWithGemini({
        requester,
        email,
        subject,
        message,
      });

      const { data: updatedRequest, error: aiUpdateError } =
        await supabaseAdmin
          .from("requests")
          .update({
            ai_summary: aiAnalysis.summary,
            classification: aiAnalysis.classification,
            urgency: aiAnalysis.urgency,
            confidence: aiAnalysis.confidence,
            customer_details: aiAnalysis.customer,
            suggested_response: aiAnalysis.suggestedResponse,
            ai_processed: true,
            category:
              aiAnalysis.classification || "Customer Complaint",
          })
          .eq("request_id", requestId)
          .select()
          .single();

      if (aiUpdateError) throw aiUpdateError;

      aiProcessed = true;

      return res.status(201).json({
        success: true,
        message: "Request created and AI analysis completed.",
        aiProcessed,
        data: updatedRequest,
      });
    } catch (analysisError) {
      console.error("AI analysis error:", analysisError.message);

      aiError = analysisError.message;

      return res.status(201).json({
        success: true,
        message: "Request saved, but AI analysis failed.",
        aiProcessed,
        aiError,
        data: savedRequest,
      });
    }
  } catch (error) {
    console.error("Create request error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to create request.",
      error: error.message,
    });
  }
});



/* ================= EMPLOYEE LOGIN API ================= */

app.post("/api/employee-login", async (req, res) => {
  const { employeeId, password } = req.body || {};

  // 1. Validate input
  if (
    typeof employeeId !== "string" ||
    typeof password !== "string" ||
    !employeeId.trim() ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      errorCode: "INVALID_INPUT",
      failedStep: "REQUEST_VALIDATION",
      message: "Employee ID and password are required.",
    });
  }

  const normalizedEmployeeId = employeeId.trim().toUpperCase();

  try {
    // 2. Find employee record
    const {
      data: employee,
      error: employeeError,
    } = await supabaseAdmin
      .from("employees")
      .select("employee_id, email, auth_user_id, status")
      .ilike("employee_id", normalizedEmployeeId)
      .maybeSingle();

    if (employeeError) {
      console.error("[EMPLOYEE LOGIN: DATABASE_ERROR]", {
        employeeId: normalizedEmployeeId,
        message: employeeError.message,
      });

      return res.status(500).json({
        success: false,
        errorCode: "DATABASE_ERROR",
        failedStep: "EMPLOYEE_LOOKUP",
        message: "Unable to verify employee account.",
      });
    }

    if (!employee) {
      console.error("[EMPLOYEE LOGIN: EMPLOYEE_NOT_FOUND]", {
        employeeId: normalizedEmployeeId,
      });

      return res.status(401).json({
        success: false,
        errorCode: "EMPLOYEE_NOT_FOUND",
        failedStep: "EMPLOYEE_LOOKUP",
        message: "Invalid Employee ID or password.",
      });
    }

    // 3. Check employee status
    if (
      String(employee.status || "").trim().toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        errorCode: "ACCOUNT_INACTIVE",
        failedStep: "EMPLOYEE_STATUS_CHECK",
        message:
          "Your employee account is inactive. Contact your administrator.",
      });
    }

    // 4. Check required employee fields
    if (!employee.email || !employee.auth_user_id) {
      console.error("[EMPLOYEE LOGIN: INCOMPLETE_EMPLOYEE_RECORD]", {
        employeeId: normalizedEmployeeId,
        hasEmail: Boolean(employee.email),
        hasAuthUserId: Boolean(employee.auth_user_id),
      });

      return res.status(403).json({
        success: false,
        errorCode: "INCOMPLETE_EMPLOYEE_RECORD",
        failedStep: "EMPLOYEE_RECORD_VALIDATION",
        message: "Employee account is not properly configured.",
      });
    }

    // 5. Authenticate with Supabase Auth
    // Use the public Supabase client, NOT supabaseAdmin.
    const {
      data: authData,
      error: authError,
    } = await supabase.auth.signInWithPassword({
      email: employee.email.trim().toLowerCase(),
      password,
    });

    if (authError) {
      console.error("[EMPLOYEE LOGIN: AUTH_FAILED]", {
        employeeId: normalizedEmployeeId,
        message: authError.message,
        status: authError.status || null,
        code: authError.code || null,
      });

      return res.status(401).json({
        success: false,
        errorCode: "AUTH_FAILED",
        failedStep: "SUPABASE_PASSWORD_AUTHENTICATION",
        message: "Invalid Employee ID or password.",
      });
    }

    if (!authData?.user || !authData?.session) {
      return res.status(401).json({
        success: false,
        errorCode: "NO_AUTH_SESSION",
        failedStep: "SESSION_CREATION",
        message: "Supabase did not return a valid login session.",
      });
    }

    // 6. Verify Auth user ID
    if (authData.user.id !== employee.auth_user_id) {
      console.error("[EMPLOYEE LOGIN: AUTH_ID_MISMATCH]", {
        employeeId: normalizedEmployeeId,
        databaseAuthUserId: employee.auth_user_id,
        authenticatedUserId: authData.user.id,
      });

      // Do not leave a mismatched user signed in.
      await supabase.auth.signOut();

      return res.status(403).json({
        success: false,
        errorCode: "AUTH_ID_MISMATCH",
        failedStep: "AUTH_USER_ID_VERIFICATION",
        message: "Employee account mapping is incorrect. Contact your administrator.",
      });
    }

    // 7. Verify employee metadata
    const metadata = authData.user.app_metadata || {};

    const metadataEmployeeId = String(
      metadata.employee_id || ""
    ).trim().toUpperCase();

    if (
      metadata.role !== "employee" ||
      metadataEmployeeId !== normalizedEmployeeId
    ) {
      console.error("[EMPLOYEE LOGIN: METADATA_MISMATCH]", {
        employeeId: normalizedEmployeeId,
        actualRole: metadata.role || null,
        actualEmployeeId: metadataEmployeeId || null,
      });

      await supabase.auth.signOut();

      return res.status(403).json({
        success: false,
        errorCode: "METADATA_MISMATCH",
        failedStep: "EMPLOYEE_METADATA_VERIFICATION",
        message: "Employee account details do not match. Contact your administrator.",
      });
    }

    // 8. Return session to frontend
    console.log("[EMPLOYEE LOGIN SUCCESS]", {
      employeeId: normalizedEmployeeId,
    });

    return res.status(200).json({
      success: true,
      errorCode: null,
      failedStep: null,
      message: "Employee login successful.",
      session: {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      },
      employee: {
        employee_id: employee.employee_id,
        email: employee.email,
      },
    });

  } catch (error) {
    console.error("[EMPLOYEE LOGIN: SERVER_ERROR]", {
      message: error?.message || "Unknown error",
      name: error?.name || null,
    });

    return res.status(500).json({
      success: false,
      errorCode: "SERVER_ERROR",
      failedStep: "UNEXPECTED_SERVER_ERROR",
      message: "Employee login failed. Check backend terminal.",
    });
  }
});



// ================= EMPLOYEE MANAGEMENT APIs =================

// 1. Fetch employees (Admin only)
app.get("/api/employees", verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("employees")
      .select(`
        id,
        employee_id,
        full_name,
        email,
        department,
        designation,
        phone,
        joining_date,
        date_of_birth,
        address,
        emergency_contact,
        gender,
        status,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Employees fetch error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch employees.",
      error: error.message,
    });
  }
});

// 2. Create employee + onboarding email

app.post("/api/employees", verifyAdmin, async (req, res) => {
  const {
    employeeId,
    fullName,
    email,
    department,
    designation,
    phone,
    joiningDate,
    dateOfBirth,
    address,
    emergencyContact,
    gender,
  } = req.body || {};

  if (!employeeId || !fullName || !email || !department || !designation) {
    return res.status(400).json({
      success: false,
      message:
        "Employee ID, name, email, department and designation are required.",
    });
  }

  const normalizedEmployeeId = employeeId.trim().toUpperCase();
  const normalizedName = fullName.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedDepartment = department.trim();
  const normalizedDesignation = designation.trim();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    !normalizedEmployeeId ||
    !normalizedName ||
    !normalizedEmail ||
    !normalizedDepartment ||
    !normalizedDesignation
  ) {
    return res.status(400).json({
      success: false,
      message: "All required employee details must be filled.",
    });
  }

  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid email address.",
    });
  }

  let createdAuthUser = null;
  let createdEmployeeRecord = null;

  try {
    // Check duplicate Employee ID
    const { data: existingEmployeeId, error: idCheckError } =
      await supabaseAdmin
        .from("employees")
        .select("id")
        .eq("employee_id", normalizedEmployeeId)
        .maybeSingle();

    if (idCheckError) throw idCheckError;

    if (existingEmployeeId) {
      return res.status(409).json({
        success: false,
        message: "Employee ID already exists.",
      });
    }

    // Check duplicate email
    const { data: existingEmployeeEmail, error: emailCheckError } =
      await supabaseAdmin
        .from("employees")
        .select("id")
        .eq("email", normalizedEmail)
        .maybeSingle();

    if (emailCheckError) throw emailCheckError;

    if (existingEmployeeEmail) {
      return res.status(409).json({
        success: false,
        message: "Employee email already exists.",
      });
    }

    // Create employee Auth account without a temporary password
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        email_confirm: true,
        app_metadata: {
          role: "employee",
          employee_id: normalizedEmployeeId,
        },
      });

    if (authError) throw authError;

    createdAuthUser = authData.user;

    if (!createdAuthUser?.id) {
      throw new Error(
        "Failed to create employee authentication account."
      );
    }

    // Insert employee record
    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("employees")
        .insert({
          employee_id: normalizedEmployeeId,
          full_name: normalizedName,
          email: normalizedEmail,
          department: normalizedDepartment,
          designation: normalizedDesignation,
          phone: phone?.trim() || null,
          joining_date: joiningDate || null,
          date_of_birth: dateOfBirth || null,
          address: address?.trim() || null,
          emergency_contact: emergencyContact?.trim() || null,
          gender: gender || null,
          auth_user_id: createdAuthUser.id,
          status: "active",
          created_by: req.adminUser.id,
        })
        .select("*")
        .single();

    if (employeeError) throw employeeError;

    createdEmployeeRecord = employee;

    // Generate password setup link
    const frontendUrl = (
      process.env.FRONTEND_URL || "http://localhost:5173"
    ).replace(/\/+$/, "");

    const passwordSetupRedirect = `${frontendUrl}/set-password`;

    const { data: linkData, error: linkError } =
      await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email: normalizedEmail,
        options: {
          redirectTo: passwordSetupRedirect,
        },
      });

    if (linkError) throw linkError;

    const passwordSetupUrl = linkData?.properties?.action_link;

    if (!passwordSetupUrl) {
      throw new Error(
        "Could not generate employee password setup link."
      );
    }

    // Send Nexora onboarding email
    await sendEmployeeOnboardingEmail({
      to: normalizedEmail,
      fullName: normalizedName,
      employeeId: normalizedEmployeeId,
      department: normalizedDepartment,
      designation: normalizedDesignation,
      passwordSetupUrl,
    });

    return res.status(201).json({
      success: true,
      message:
        "Employee created successfully. Nexora password setup email sent.",
      emailSent: true,
      data: employee,
    });
  } catch (error) {
    console.error("Employee creation error:", error);

    // Rollback employee record
    if (createdEmployeeRecord?.id) {
      try {
        const { error: rollbackError } = await supabaseAdmin
          .from("employees")
          .delete()
          .eq("id", createdEmployeeRecord.id);

        if (rollbackError) throw rollbackError;
      } catch (rollbackError) {
        console.error(
          "Employee database rollback error:",
          rollbackError.message
        );
      }
    }

    // Rollback Auth user
    if (createdAuthUser?.id) {
      try {
        const { error: rollbackError } =
          await supabaseAdmin.auth.admin.deleteUser(
            createdAuthUser.id
          );

        if (rollbackError) throw rollbackError;
      } catch (rollbackError) {
        console.error(
          "Employee Auth rollback error:",
          rollbackError.message
        );
      }
    }

    return res.status(400).json({
      success: false,
      message:
        error.message ||
        "Failed to create employee or send onboarding email.",
    });
  }
});

// 3. Activate / Deactivate employee (Admin only)
app.patch("/api/employees/:id/status", verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Status must be active or inactive.",
    });
  }

  try {
    // Fetch employee
    const { data: employee, error: fetchError } =
      await supabaseAdmin
        .from("employees")
        .select("id, employee_id, full_name, email, auth_user_id, status")
        .eq("id", id)
        .single();

    if (fetchError || !employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    // Update Supabase Auth access
    if (employee.auth_user_id) {
      const { error: authError } =
        await supabaseAdmin.auth.admin.updateUserById(
          employee.auth_user_id,
          {
            ban_duration:
              status === "inactive" ? "876000h" : "none",
          }
        );

      if (authError) {
        console.error("Employee Auth status error:", authError.message);
        throw authError;
      }
    }

    // Update database status
    const { data: updatedEmployee, error: updateError } =
      await supabaseAdmin
        .from("employees")
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select(
          "id, employee_id, full_name, email, department, designation, status, created_at"
        )
        .single();

    if (updateError) {
      // Restore Auth ban status if DB update fails
      if (employee.auth_user_id) {
        await supabaseAdmin.auth.admin.updateUserById(
          employee.auth_user_id,
          {
            ban_duration:
              employee.status === "inactive" ? "876000h" : "none",
          }
        );
      }

      throw updateError;
    }

    return res.json({
      success: true,
      message: `Employee ${
        status === "active" ? "activated" : "deactivated"
      } successfully.`,
      data: updatedEmployee,
    });
  } catch (error) {
    console.error("Employee status update error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update employee status.",
      error: error.message,
    });
  }
});

// 4. Edit employee details + personal details + notify new email
app.patch("/api/employees/:id", verifyAdmin, async (req, res) => {
  const { id } = req.params;

  const {
    fullName,
    email,
    department,
    designation,
    phone,
    joiningDate,
    dateOfBirth,
    address,
    emergencyContact,
    gender,
  } = req.body || {};

  // Required fields
  if (
    typeof fullName !== "string" ||
    typeof email !== "string" ||
    typeof department !== "string" ||
    typeof designation !== "string"
  ) {
    return res.status(400).json({
      success: false,
      message: "Name, email, department and designation are required.",
    });
  }

  const normalizedName = fullName.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedDepartment = department.trim();
  const normalizedDesignation = designation.trim();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    !normalizedName ||
    !normalizedEmail ||
    !normalizedDepartment ||
    !normalizedDesignation ||
    !emailRegex.test(normalizedEmail)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid employee details.",
    });
  }

  let existingEmployee = null;
  let authEmailChanged = false;
  let databaseUpdated = false;

  try {
    // Fetch existing employee
    const { data: employee, error: fetchError } =
      await supabaseAdmin
        .from("employees")
        .select("*")
        .eq("id", id)
        .single();

    if (fetchError || !employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    existingEmployee = employee;

    const oldEmail = employee.email.trim().toLowerCase();
    const emailChanged = oldEmail !== normalizedEmail;

    // Check duplicate email excluding current employee
    const { data: duplicateEmail, error: duplicateError } =
      await supabaseAdmin
        .from("employees")
        .select("id")
        .eq("email", normalizedEmail)
        .neq("id", id)
        .maybeSingle();

    if (duplicateError) throw duplicateError;

    if (duplicateEmail) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered to another employee.",
      });
    }

    // Update Auth email if changed
    if (emailChanged && employee.auth_user_id) {
      const { error: authError } =
        await supabaseAdmin.auth.admin.updateUserById(
          employee.auth_user_id,
          {
            email: normalizedEmail,
            email_confirm: true,
          }
        );

      if (authError) throw authError;

      authEmailChanged = true;
    }

    // Update ALL employee details in Supabase
    const { data: updatedEmployee, error: updateError } =
      await supabaseAdmin
        .from("employees")
        .update({
          full_name: normalizedName,
          email: normalizedEmail,
          department: normalizedDepartment,
          designation: normalizedDesignation,

          // Personal details
          phone: phone?.trim() || null,
          joining_date: joiningDate || null,
          date_of_birth: dateOfBirth || null,
          address: address?.trim() || null,
          emergency_contact: emergencyContact?.trim() || null,
          gender: gender || null,

          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();

    if (updateError) throw updateError;

    databaseUpdated = true;

    // Notify only if email changed
    if (emailChanged) {
      await sendEmployeeEmailChangedEmail({
        to: normalizedEmail,
        fullName: normalizedName,
        employeeId: employee.employee_id,
        department: normalizedDepartment,
        designation: normalizedDesignation,
      });
    }

    return res.json({
      success: true,
      emailChanged,
      emailNotificationSent: emailChanged,
      message: emailChanged
        ? "Employee details updated and notification sent to the new email."
        : "Employee details updated successfully.",
      data: updatedEmployee,
    });
  } catch (error) {
    console.error("Employee edit error:", error.message);

    // Rollback DB update
    if (databaseUpdated && existingEmployee) {
      try {
        await supabaseAdmin
          .from("employees")
          .update({
            full_name: existingEmployee.full_name,
            email: existingEmployee.email,
            department: existingEmployee.department,
            designation: existingEmployee.designation,

            // Restore personal details
            phone: existingEmployee.phone,
            joining_date: existingEmployee.joining_date,
            date_of_birth: existingEmployee.date_of_birth,
            address: existingEmployee.address,
            emergency_contact: existingEmployee.emergency_contact,
            gender: existingEmployee.gender,

            updated_at: new Date().toISOString(),
          })
          .eq("id", id);
      } catch (rollbackError) {
        console.error(
          "Employee database rollback error:",
          rollbackError.message
        );
      }
    }

    // Rollback Auth email
    if (
      authEmailChanged &&
      existingEmployee?.auth_user_id &&
      existingEmployee?.email
    ) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(
          existingEmployee.auth_user_id,
          {
            email: existingEmployee.email,
            email_confirm: true,
          }
        );
      } catch (rollbackError) {
        console.error(
          "Auth email rollback error:",
          rollbackError.message
        );
      }
    }

    return res.status(500).json({
      success: false,
      message:
        "Failed to update employee details or send email notification. Changes were rolled back where possible.",
      error: error.message,
    });
  }
});


// ================= DELETE EMPLOYEE API =================

app.delete("/api/employees/:id", verifyAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    // Find employee first
    const { data: employee, error: fetchError } = await supabaseAdmin
      .from("employees")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    // Delete Supabase Auth account first (revoke login access)
    if (employee.auth_user_id) {
      const { error: authDeleteError } =
        await supabaseAdmin.auth.admin.deleteUser(employee.auth_user_id);

      if (authDeleteError) {
        throw authDeleteError;
      }
    }

    // Delete employee database record
    const { error: deleteError } = await supabaseAdmin
      .from("employees")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    return res.json({
      success: true,
      message: "Employee deleted successfully.",
      data: {
        id: employee.id,
        employee_id: employee.employee_id,
      },
    });
  } catch (error) {
    console.error("Employee deletion error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete employee.",
      error: error.message,
    });
  }
});



/* ================= SALARY MANAGEMENT APIs ================= */

// ============================================
// SALARY MANAGEMENT APIs - NEXORA
// ============================================


// 1. FETCH ALL SALARY RECORDS (ADMIN ONLY)

app.get("/api/salary", verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("salary_records")
      .select("*")
      .order("salary_month", { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      data: data || [],
    });

  } catch (error) {
    console.error("Salary fetch error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch salary records.",
      error: error.message,
    });
  }
});


// 2. CREATE / UPDATE MONTHLY SALARY (ADMIN ONLY)


app.post("/api/salary", verifyAdmin, async (req, res) => {
  try {
    const {
      employee_id,
      salary_month,
      basic_salary,
      allowances = 0,
      bonus = 0,
      deductions = 0,
      currency = "INR",
      payment_status = "Pending",
      notes = "",
    } = req.body || {};

    // Validate required fields
    if (
      !employee_id ||
      !salary_month ||
      basic_salary === undefined ||
      basic_salary === null
    ) {
      return res.status(400).json({
        success: false,
        message: "Employee, salary month and basic salary are required.",
      });
    }

    // Validate salary month
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(salary_month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid salary month. Use YYYY-MM-01 format.",
      });
    }

    // Validate amounts
    const basic = Number(basic_salary);
    const allowanceAmount = Number(allowances);
    const bonusAmount = Number(bonus);
    const deductionAmount = Number(deductions);

    const amounts = [
      basic,
      allowanceAmount,
      bonusAmount,
      deductionAmount,
    ];

    if (
      amounts.some(
        (amount) => !Number.isFinite(amount) || amount < 0
      ) ||
      basic <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid non-negative salary amounts.",
      });
    }

    // Validate payment status
    const normalizedStatus = String(payment_status).toLowerCase();

    if (!["paid", "pending", "processing"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Payment status must be Paid, Pending or Processing.",
      });
    }

    // Validate currency
    const allowedCurrencies = ["INR", "USD", "AED", "EUR"];

    if (!allowedCurrencies.includes(currency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid currency.",
      });
    }

    // Calculate net salary
    const netSalary =
      basic +
      allowanceAmount +
      bonusAmount -
      deductionAmount;

    if (netSalary < 0) {
      return res.status(400).json({
        success: false,
        message: "Deductions cannot exceed total earnings.",
      });
    }

    // Fetch employee including registered email
    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("employees")
        .select("id, employee_id, full_name, email")
        .eq("id", employee_id)
        .maybeSingle();

    if (employeeError) throw employeeError;

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    // Check existing salary record
    const { data: existingSalary, error: existingError } =
      await supabaseAdmin
        .from("salary_records")
        .select("id, paid_at, salary_credit_email_sent_at")
        .eq("employee_id", employee.id)
        .eq("salary_month", salary_month)
        .maybeSingle();

    if (existingError) throw existingError;

    const now = new Date().toISOString();

    // Prepare salary data
    const salaryData = {
      employee_id: employee.id,
      salary_month,
      basic_salary: basic,
      allowances: allowanceAmount,
      bonus: bonusAmount,
      deductions: deductionAmount,
      net_salary: netSalary,
      currency,
      payment_status: normalizedStatus,
      paid_at:
        normalizedStatus === "paid"
          ? existingSalary?.paid_at || now
          : null,
      notes:
        typeof notes === "string"
          ? notes.trim() || null
          : null,
      updated_at: now,
    };

    // Save salary record
    const { data, error } = await supabaseAdmin
      .from("salary_records")
      .upsert(salaryData, {
        onConflict: "employee_id,salary_month",
      })
      .select("*")
      .single();

    if (error) throw error;

    // Send email only when salary is Paid
    // Do not send again if notification was already sent.
    let emailSent = false;
    let emailMessage = "No salary credit email required.";

    if (
      normalizedStatus === "paid" &&
      !existingSalary?.salary_credit_email_sent_at
    ) {
      if (!employee.email) {
        emailMessage = "Employee email address is missing.";
      } else {
        try {
          const monthLabel = new Date(
            `${salary_month}T00:00:00`
          ).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          });

          const formattedSalary = new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency,
            minimumFractionDigits: 2,
          }).format(netSalary);

          await sendCustomerEmail({
            to: employee.email,
            subject: `Salary Credited Successfully - ${monthLabel} | Nexora`,
            message: `Dear ${employee.full_name || "Employee"},

Your salary has been marked as credited successfully.

Salary Month: ${monthLabel}
Employee ID: ${employee.employee_id}
Net Salary: ${formattedSalary}
Payment Status: Paid

Thank you,
Nexora HR Team`,
          });

          // Mark email as sent only after successful delivery to mail provider
          const { error: emailUpdateError } = await supabaseAdmin
            .from("salary_records")
            .update({
              salary_credit_email_sent_at: new Date().toISOString(),
            })
            .eq("id", data.id);

          if (emailUpdateError) {
            console.error(
              "Salary email tracking error:",
              emailUpdateError.message
            );
            emailMessage =
              "Email sent, but notification tracking could not be saved.";
          } else {
            emailSent = true;
            emailMessage = "Salary credit email sent successfully.";
          }
        } catch (emailError) {
          console.error(
            "Salary credit email error:",
            emailError.message
          );

          emailMessage =
            "Salary saved, but email could not be sent.";
        }
      }
    } else if (normalizedStatus === "paid") {
      emailSent = true;
      emailMessage = "Salary credit email was already sent.";
    }

    return res.status(201).json({
      success: true,
      message: "Salary record saved successfully.",
      data,
      emailSent,
      emailMessage,
    });

  } catch (error) {
    console.error("Salary save error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to save salary record.",
      error: error.message,
    });
  }
});


// 3. FETCH LOGGED-IN EMPLOYEE'S OWN SALARY RECORDS

app.get("/api/employee/salary", async (req, res) => {
  try {

    // Get authorization token

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];


    // Verify Supabase Auth session

    const { data: authData, error: authError } =
      await supabaseAdmin.auth.getUser(token);

    if (authError || !authData?.user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session.",
      });
    }

    const user = authData.user;


    // Verify employee role

    if (user.app_metadata?.role !== "employee") {
      return res.status(403).json({
        success: false,
        message: "Employee access only.",
      });
    }


    // Find active employee using authenticated Auth UUID

    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("employees")
        .select(`
          id,
          employee_id,
          full_name,
          email,
          designation,
          department
        `)
        .eq("auth_user_id", user.id)
        .eq("status", "active")
        .maybeSingle();

    if (employeeError) throw employeeError;

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Active employee record not found.",
      });
    }


    // Fetch ONLY this employee's salary records

    const { data: salaryRecords, error: salaryError } =
      await supabaseAdmin
        .from("salary_records")
        .select("*")
        .eq("employee_id", employee.id)
        .order("salary_month", { ascending: false });

    if (salaryError) throw salaryError;


    return res.json({
      success: true,
      employee,
      data: salaryRecords || [],
    });

  } catch (error) {
    console.error("Employee salary fetch error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch salary records.",
      error: error.message,
    });
  }
});


// 4. DELETE SALARY RECORD (ADMIN ONLY)

app.delete("/api/salary/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Salary record ID is required.",
      });
    }

    const { data, error } = await supabaseAdmin
      .from("salary_records")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Salary record not found.",
      });
    }

    return res.json({
      success: true,
      message: "Salary record deleted successfully.",
    });

  } catch (error) {
    console.error("Salary delete error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete salary record.",
      error: error.message,
    });
  }
});

// EMPLOYEE ACCEPT / REJECT SALARY

app.patch("/api/employee/salary/:id/approval", verifyEmployee, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejection_reason } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid approval status.",
      });
    }

    // Verify this salary belongs to the logged-in employee
    const { data: salary, error: salaryError } = await supabaseAdmin
      .from("salary_records")
      .select("id, employee_id, employee_approval_status")
      .eq("id", id)
      .eq("employee_id", req.employee.id)
      .maybeSingle();

    if (salaryError) throw salaryError;

    if (!salary) {
      return res.status(404).json({
        success: false,
        message: "Salary record not found for this employee.",
      });
    }

    const updateData = {
      employee_approval_status: status,
      employee_approved_at: new Date().toISOString(),
      employee_rejection_reason:
        status === "rejected" ? String(rejection_reason || "").trim() : null,
    };

    const { data, error } = await supabaseAdmin
      .from("salary_records")
      .update(updateData)
      .eq("id", id)
      .eq("employee_id", req.employee.id)
      .select()
      .single();

    if (error) throw error;

    return res.json({
      success: true,
      message: `Salary ${status} successfully.`,
      data,
    });
  } catch (error) {
    console.error("Employee salary approval error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update salary approval.",
      error: error.message,
    });
  }
});


// ================= ANNOUNCEMENT APIs =================

// 1. Fetch announcements
app.get("/api/announcements", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session.",
      });
    }

    const userEmail = authData.user.email
      ?.trim()
      .toLowerCase();

    const adminEmail = process.env.ADMIN_EMAIL
      ?.trim()
      .toLowerCase();

    const isAdmin =
      adminEmail && userEmail === adminEmail;

    let query = supabaseAdmin
      .from("announcements")
      .select("*")
      .order("created_at", { ascending: false });

    // Employees can view published announcements only
    if (!isAdmin) {
      query = query.eq("is_published", true);
    }

    const { data, error } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: data || [],
    });

  } catch (error) {
    console.error("Announcements fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch announcements.",
      error: error.message,
    });
  }
});


// 2. Create announcement (ADMIN ONLY)
app.post("/api/announcements", verifyAdmin, async (req, res) => {
  try {
    const { title, message, category } = req.body || {};

    if (
      typeof title !== "string" ||
      typeof message !== "string" ||
      !title.trim() ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Title and message are required.",
      });
    }

    const { data, error } = await supabaseAdmin
      .from("announcements")
      .insert({
        title: title.trim(),
        message: message.trim(),
        category: category || "General",
        is_published: true,
      })
      .select("*")
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: "Announcement published successfully.",
      data,
    });

  } catch (error) {
    console.error("Announcement create error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to publish announcement.",
      error: error.message,
    });
  }
});


// 3. Delete announcement (ADMIN ONLY)
app.delete(
  "/api/announcements/:id",
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: "Announcement ID is required.",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("announcements")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Announcement not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Announcement deleted successfully.",
      });

    } catch (error) {
      console.error("Announcement delete error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to delete announcement.",
        error: error.message,
      });
    }
  }
);

 // ==========================================
 // AUTOMATIC PROJECT STATUS HELPER
 // ==========================================

function getProjectStatus(progress) {
  if (progress >= 100) return "Completed";
  if (progress >= 40) return "On Track";
  return "Delayed";
}


// ================= PROJECT APIs =================


// 1. FETCH ALL PROJECTS

app.get("/api/projects", verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      data: data || [],
    });
  } catch (error) {
    console.error("Projects fetch error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch projects.",
      error: error.message,
    });
  }
});


// 2. CREATE PROJECT + SAVE ADMIN-ENTERED TASKS


// CREATE PROJECT + GENERATE AI DAILY TASKS

app.post("/api/projects", verifyAdmin, async (req, res) => {
  let createdProjectId = null;

  try {
    const {
      project_name,
      description,
      assigned_team,
      start_date,
      deadline,
    } = req.body || {};

    // 1. Validate project details
    if (
      !project_name?.trim() ||
      !assigned_team?.trim() ||
      !start_date ||
      !deadline
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Project name, employee code, start date and deadline are required.",
      });
    }

    if (deadline < start_date) {
      return res.status(400).json({
        success: false,
        message: "Deadline cannot be earlier than start date.",
      });
    }

    // 2. Calculate project duration
    const startDate = new Date(`${start_date}T00:00:00.000Z`);
    const endDate = new Date(`${deadline}T00:00:00.000Z`);

    const totalDays =
      Math.floor((endDate - startDate) / 86400000) + 1;

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      totalDays < 1 ||
      totalDays > 365
    ) {
      return res.status(400).json({
        success: false,
        message: "Project duration must be between 1 and 365 days.",
      });
    }

    // 3. Find active employee
    const employeeCode = assigned_team.trim().toUpperCase();

    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("employees")
        .select("id, employee_id, full_name")
        .eq("employee_id", employeeCode)
        .eq("status", "active")
        .maybeSingle();

    if (employeeError) throw employeeError;

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: `Active employee ${employeeCode} not found.`,
      });
    }

    // 4. Generate AI tasks BEFORE creating project
    const generatedTasks = await generateProjectDailyTasks({
      project_name: project_name.trim(),
      description: description?.trim() || "",
      start_date,
      deadline,
    });

    if (
      !Array.isArray(generatedTasks) ||
      generatedTasks.length === 0
    ) {
      throw new Error("AI could not generate project tasks.");
    }

    // 5. Create project
    const { data: project, error: projectError } =
      await supabaseAdmin
        .from("projects")
        .insert({
          project_name: project_name.trim(),
          description: description?.trim() || "",
          assigned_team: employee.employee_id,
          assigned_employee_id: employee.id,
          start_date,
          deadline,
          progress: 0,
          status: "Delayed",
          created_by: req.adminUser.id,
        })
        .select("*")
        .single();

    if (projectError) throw projectError;

    createdProjectId = project.id;

    // 6. Prepare AI-generated daily tasks
    const tasksToInsert = generatedTasks.map((task) => {
      const taskDate = new Date(startDate);

      taskDate.setUTCDate(
        taskDate.getUTCDate() + task.day_number - 1
      );

      return {
        title: task.title,
        description: task.description,
        employee_id: employee.id,
        assigned_by: req.adminUser.id,
        priority: task.priority,
        status: "pending",
        deadline: taskDate.toISOString().slice(0, 10),
        project_id: project.id,
        day_number: task.day_number,
      };
    });

    // 7. Save AI tasks into database
    const { data: savedTasks, error: tasksError } =
      await supabaseAdmin
        .from("tasks")
        .insert(tasksToInsert)
        .select("*");

    if (tasksError) throw tasksError;

    // 8. Success response
    return res.status(201).json({
      success: true,
      message: `Project assigned to ${employee.full_name}. Nexora AI generated ${savedTasks.length} daily tasks.`,
      data: project,
      tasks: savedTasks,
    });
  } catch (error) {
    console.error("Create AI project error:", error);

    // 9. Cleanup if task saving fails
    if (createdProjectId) {
      await supabaseAdmin
        .from("tasks")
        .delete()
        .eq("project_id", createdProjectId);

      await supabaseAdmin
        .from("projects")
        .delete()
        .eq("id", createdProjectId);
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create project with AI-generated tasks.",
      error: error.message,
    });
  }
});


// 3. DELETE PROJECT + RELATED TASKS

app.delete("/api/projects/:id", verifyAdmin, async (req, res) => {
  try {
    const projectId = req.params.id;

    // Check project exists
    const { data: project, error: projectFetchError } =
      await supabaseAdmin
        .from("projects")
        .select("id")
        .eq("id", projectId)
        .maybeSingle();

    if (projectFetchError) throw projectFetchError;

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    // Delete related tasks first
    const { error: tasksDeleteError } = await supabaseAdmin
      .from("tasks")
      .delete()
      .eq("project_id", projectId);

    if (tasksDeleteError) throw tasksDeleteError;

    // Delete project
    const { error: projectDeleteError } = await supabaseAdmin
      .from("projects")
      .delete()
      .eq("id", projectId);

    if (projectDeleteError) throw projectDeleteError;

    return res.json({
      success: true,
      message: "Project and related tasks deleted successfully.",
    });
  } catch (error) {
    console.error("Delete project error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete project.",
      error: error.message,
    });
  }
});


// ==========================================
// EMPLOYEE TASK APIs
// ==========================================


// VERIFY LOGGED-IN EMPLOYEE

async function verifyEmployee(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required.",
      });
    }

    const token = authHeader.split(" ")[1];

    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired login session.",
      });
    }

    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("employees")
        .select("id, employee_id, full_name, status")
        .eq("auth_user_id", user.id)
        .eq("status", "active")
        .maybeSingle();

    if (employeeError) throw employeeError;

    if (!employee) {
      return res.status(403).json({
        success: false,
        message: "Active employee record not found.",
      });
    }

    req.employee = employee;
    next();
  } catch (error) {
    console.error("Employee authentication error:", error);

    return res.status(500).json({
      success: false,
      message: "Employee authentication failed.",
    });
  }
}


// 1. GET LOGGED-IN EMPLOYEE TASKS

app.get("/api/employee/tasks", verifyEmployee, async (req, res) => {
  try {
    const { data: tasks, error } = await supabaseAdmin
      .from("tasks")
      .select("*")
      .eq("employee_id", req.employee.id)
      .order("deadline", { ascending: true })
      .order("day_number", { ascending: true });

    if (error) throw error;

    const projectIds = [
      ...new Set(
        (tasks || [])
          .map((task) => task.project_id)
          .filter(Boolean)
      ),
    ];

    let projects = [];

    if (projectIds.length > 0) {
      const { data: projectData, error: projectError } =
        await supabaseAdmin
          .from("projects")
          .select(
            "id, project_name, description, start_date, deadline, status, progress"
          )
          .in("id", projectIds);

      if (projectError) throw projectError;

      projects = projectData || [];
    }

    const projectMap = new Map(
      projects.map((project) => [project.id, project])
    );

    const tasksWithProjects = (tasks || []).map((task) => ({
      ...task,
      project: projectMap.get(task.project_id) || null,
    }));

    return res.json({
      success: true,
      employee: req.employee,
      tasks: tasksWithProjects,
    });
  } catch (error) {
    console.error("Fetch employee tasks error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch employee tasks.",
      error: error.message,
    });
  }
});



// 2. UPDATE EMPLOYEE TASK STATUS
// 3. AUTOMATICALLY RECALCULATE PROJECT PROGRESS + STATUS

app.patch(
  "/api/employee/tasks/:id/complete",
  verifyEmployee,
  async (req, res) => {
    try {
      const taskId = req.params.id;

      // Accept completed or pending from employee checklist
      const requestedStatus = req.body?.status || "completed";

      if (!["completed", "pending"].includes(requestedStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status.",
        });
      }

      const now = new Date().toISOString();

      // 1. Update task belonging to logged-in employee only
      const { data: updatedTask, error: taskError } =
        await supabaseAdmin
          .from("tasks")
          .update({
            status: requestedStatus,
            completed_at:
              requestedStatus === "completed" ? now : null,
            updated_at: now,
          })
          .eq("id", taskId)
          .eq("employee_id", req.employee.id)
          .select("*")
          .maybeSingle();

      if (taskError) throw taskError;

      if (!updatedTask) {
        return res.status(404).json({
          success: false,
          message: "Task not found or not assigned to you.",
        });
      }

      let updatedProject = null;

      // 2. Recalculate linked project progress
      if (updatedTask.project_id) {
        const { data: projectTasks, error: fetchError } =
          await supabaseAdmin
            .from("tasks")
            .select("id, status")
            .eq("project_id", updatedTask.project_id);

        if (fetchError) throw fetchError;

        const totalTasks = projectTasks?.length || 0;

        const completedTasks = (projectTasks || []).filter(
          (task) => task.status === "completed"
        ).length;

        const progress =
          totalTasks > 0
            ? Math.round((completedTasks / totalTasks) * 100)
            : 0;

        // 3. Calculate project status
        let projectStatus = "Delayed";

        if (progress === 100) {
          projectStatus = "Completed";
        } else if (progress >= 40) {
          projectStatus = "On Track";
        }

        // 4. Save progress and status in projects table
        const { data: project, error: updateError } =
          await supabaseAdmin
            .from("projects")
            .update({
              progress,
              status: projectStatus,
              updated_at: now,
            })
            .eq("id", updatedTask.project_id)
            .select("*")
            .single();

        if (updateError) throw updateError;

        updatedProject = project;
      }

      return res.json({
        success: true,
        message: "Task status and project progress updated successfully.",
        task: updatedTask,
        project: updatedProject,
      });
    } catch (error) {
      console.error("Employee task status update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update task status.",
        error: error.message,
      });
    }
  }
);


// CREATE AND SEND OFFER LETTER
app.post("/api/offers/send", verifyAdmin, async (req, res) => {
  try {
    const {
      email,
      fullName,
      employeeId,
      department,
      designation,
      salary,
      joiningDate,
      shiftTiming,
    } = req.body;

    if (
      !email ||
      !fullName ||
      !employeeId ||
      !designation ||
      !salary ||
      !joiningDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required offer details.",
      });
    }

    await sendOfferLetterEmail({
      to: email,
      fullName,
      employeeId,
      department,
      designation,
      salary,
      joiningDate,
      shiftTiming: shiftTiming || "9:00 AM – 6:00 PM",
      companyName: "Nexora",
    });

    return res.status(200).json({
      success: true,
      message: "Offer letter sent successfully.",
    });
  } catch (error) {
    console.error("Offer Letter Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send offer letter.",
    });
  }
});

// TEST OFFER LETTER API IN BROWSER
app.get("/api/offers/send", (req, res) => {
  res.send("Nexora Offer Letter API is running. Use the Admin page to send an offer.");
});


app.get("/api/offers/preview", (req, res) => {
  try {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 35, bottom: 35, left: 48, right: 48 },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'inline; filename="Nexora_Offer_Letter_Preview.pdf"'
    );

    doc.pipe(res);

    const blue = "#173B70";
    const dark = "#263445";
    const grey = "#65758B";
    const border = "#D8E1ED";
    const lightBlue = "#EEF3FA";
    const left = 48;
    const right = doc.page.width - 48;
    const width = right - left;

    // HEADER
    doc.font("Helvetica-Bold").fontSize(22)
      .fillColor(blue).text("NEXORA", left, 35);

    doc.font("Helvetica").fontSize(8)
      .fillColor(grey).text("BUSINESS SOLUTIONS", left, 61);

    doc.font("Helvetica-Bold").fontSize(8)
      .fillColor(grey).text("HUMAN RESOURCES DEPARTMENT", left, 47, {
        width,
        align: "right",
      });

    doc.moveTo(left, 82).lineTo(right, 82)
      .lineWidth(1).strokeColor(blue).stroke();

    // DATE
    doc.font("Helvetica").fontSize(8.5)
      .fillColor(grey).text("Date: 04 December 2026", left, 99, {
        width,
        align: "right",
      });

    // CANDIDATE DETAILS
    doc.font("Helvetica-Bold").fontSize(9)
      .fillColor(dark).text("To,", left, 126);

    doc.font("Helvetica-Bold").fontSize(10)
      .fillColor(dark).text("Test Employee", left, 141);

    doc.font("Helvetica").fontSize(8.5)
      .fillColor(grey).text("Employee ID: EMP-TEST-001", left, 156);

    // SUBJECT
    doc.font("Helvetica-Bold").fontSize(9.5)
      .fillColor(blue).text(
        "Subject: Letter of Employment Offer",
        left,
        184
      );

    // INTRODUCTION
    doc.font("Helvetica").fontSize(9)
      .fillColor(dark).text("Dear Test Employee,", left, 211);

    doc.font("Helvetica").fontSize(8.7)
      .fillColor(dark).text(
        "We are pleased to offer you employment with Nexora for the position of Frontend Developer in the IT Department. We believe your contribution will be valuable to our organization.",
        left,
        230,
        {
          width,
          lineGap: 3,
          align: "justify",
        }
      );

    // EMPLOYMENT DETAILS
    doc.font("Helvetica-Bold").fontSize(9.5)
      .fillColor(blue).text("1. EMPLOYMENT DETAILS", left, 276);

    const rows = [
      ["Employee Name", "Test Employee"],
      ["Employee ID", "EMP-TEST-001"],
      ["Department", "IT"],
      ["Designation", "Frontend Developer"],
      ["Salary", "INR 30,000"],
      ["Joining Date", "01 January 2027"],
      ["Working Hours", "9:00 AM – 6:00 PM"],
    ];

    let y = 296;
    const rowHeight = 24;
    const labelWidth = 175;

    rows.forEach(([label, value], index) => {
      doc.rect(left, y, width, rowHeight)
        .fillAndStroke(index % 2 === 0 ? lightBlue : "#FFFFFF", border);

      doc.font("Helvetica-Bold").fontSize(8.5)
        .fillColor(dark).text(label, left + 9, y + 7, {
          width: labelWidth,
        });

      doc.font("Helvetica").fontSize(8.5)
        .fillColor(dark).text(value, left + labelWidth, y + 7, {
          width: width - labelWidth - 12,
        });

      y += rowHeight;
    });

    // TERMS
    doc.font("Helvetica-Bold").fontSize(9.5)
      .fillColor(blue).text("2. TERMS AND CONDITIONS", left, 475);

    const terms = [
      "1. Employment will be governed by Nexora company policies and procedures.",
      "2. Professional conduct and confidentiality are expected at all times.",
      "3. Your responsibilities will be communicated by your reporting manager.",
      "4. Please sign this letter and return it by replying to the offer email.",
    ];

    let termY = 495;

    terms.forEach((term) => {
      doc.font("Helvetica").fontSize(8.2)
        .fillColor(dark).text(term, left + 3, termY, {
          width: width - 6,
        });

      termY += 18;
    });

    // CLOSING
    doc.font("Helvetica").fontSize(8.7)
      .fillColor(dark).text(
        "We look forward to welcoming you to Nexora and wish you success in your new role.",
        left,
        574,
        { width }
      );

    doc.font("Helvetica").fontSize(8.7)
      .fillColor(dark).text("Sincerely,", left, 600);

    // SIGNATURE SECTION - TWO COLUMNS
    const signatureY = 660;
    const columnGap = 35;
    const columnWidth = (width - columnGap) / 2;
    const candidateX = left + columnWidth + columnGap;

    // HR LEFT
    doc.moveTo(left, signatureY)
      .lineTo(left + columnWidth - 12, signatureY)
      .lineWidth(0.8).strokeColor(dark).stroke();

    doc.font("Helvetica-Bold").fontSize(9)
      .fillColor(blue).text("Gunaseelan K.", left, signatureY + 9);

    doc.font("Helvetica").fontSize(8)
      .fillColor(grey).text("Human Resources", left, signatureY + 23);

    doc.font("Helvetica").fontSize(8)
      .fillColor(grey).text("Nexora", left, signatureY + 36);

    // CANDIDATE RIGHT
    doc.moveTo(candidateX, signatureY)
      .lineTo(right, signatureY)
      .lineWidth(0.8).strokeColor(dark).stroke();

    doc.font("Helvetica-Bold").fontSize(9)
      .fillColor(blue).text("Candidate Signature", candidateX, signatureY + 9);

    doc.font("Helvetica").fontSize(8)
      .fillColor(grey).text("Name: Test Employee", candidateX, signatureY + 23);

    doc.font("Helvetica").fontSize(8)
      .fillColor(grey).text("Date: __________________", candidateX, signatureY + 36);

    // RETURN INSTRUCTION
    doc.roundedRect(left, 720, width, 32, 4)
      .fill(lightBlue);

    doc.font("Helvetica-Bold").fontSize(8)
      .fillColor(blue).text(
        "IMPORTANT: Please sign the candidate section and reply to the offer email with the signed letter attached.",
        left + 10,
        731,
        {
          width: width - 20,
          align: "center",
        }
      );

    // FOOTER
    doc.moveTo(left, 778).lineTo(right, 778)
      .lineWidth(0.6).strokeColor(border).stroke();

    doc.font("Helvetica").fontSize(7)
      .fillColor(grey).text(
        "NEXORA | CONFIDENTIAL EMPLOYMENT DOCUMENT",
        left,
        789,
        {
          width,
          align: "center",
        }
      );

    doc.end();
  } catch (error) {
    console.error("Offer Preview Error:", error);

    if (!res.headersSent) {
      res.status(500).send("Unable to generate offer letter preview.");
    }
  }
});

// ================= START SERVER =================

app.listen(PORT, () => {
  console.log(`🚀 FlowPilot AI API running at http://localhost:${PORT}`);
});