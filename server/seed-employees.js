/**
 * node server/seed-employees.js
 * Creates 10 employees with Auth accounts, DB records,
 * attendance, leave requests, salary records, projects & tasks.
 */

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config();

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// ─── 10 Employees ───────────────────────────────────────────
const EMPLOYEES = [
  { id: "EMP-1001", name: "Dhiyash R",      email: "dhiyash.0323@gmail.com",        dept: "Information Technology",  desig: "Software Developer",        gender: "Male",   phone: "9876543210", joining: "2024-01-15" },
  { id: "EMP-1002", name: "Priya Sharma",   email: "priya.sharma.nexora@gmail.com",  dept: "Human Resources",         desig: "HR Manager",                gender: "Female", phone: "9876543211", joining: "2023-06-01" },
  { id: "EMP-1003", name: "Arjun Mehta",    email: "arjun.mehta.nexora@gmail.com",   dept: "Finance & Accounts",      desig: "Accountant",                gender: "Male",   phone: "9876543212", joining: "2023-08-20" },
  { id: "EMP-1004", name: "Sneha Patel",    email: "sneha.patel.nexora@gmail.com",   dept: "Sales & Marketing",       desig: "Marketing Executive",       gender: "Female", phone: "9876543213", joining: "2024-02-10" },
  { id: "EMP-1005", name: "Karthik Rajan",  email: "karthik.rajan.nexora@gmail.com", dept: "Information Technology",  desig: "Frontend Developer",        gender: "Male",   phone: "9876543214", joining: "2024-03-05" },
  { id: "EMP-1006", name: "Meena Krishnan", email: "meena.krishnan.nexora@gmail.com",dept: "Customer Service",        desig: "Customer Service Executive", gender: "Female", phone: "9876543215", joining: "2023-11-15" },
  { id: "EMP-1007", name: "Rahul Verma",    email: "rahul.verma.nexora@gmail.com",   dept: "Operations",              desig: "Operations Manager",        gender: "Male",   phone: "9876543216", joining: "2023-04-01" },
  { id: "EMP-1008", name: "Anitha Devi",    email: "anitha.devi.nexora@gmail.com",   dept: "Administration",          desig: "Admin Executive",           gender: "Female", phone: "9876543217", joining: "2024-01-20" },
  { id: "EMP-1009", name: "Vijay Kumar",    email: "vijay.kumar.nexora@gmail.com",   dept: "Engineering",             desig: "Engineer",                  gender: "Male",   phone: "9876543218", joining: "2023-09-10" },
  { id: "EMP-1010", name: "Lakshmi Nair",   email: "lakshmi.nair.nexora@gmail.com",  dept: "Finance & Accounts",      desig: "Finance Manager",           gender: "Female", phone: "9876543219", joining: "2023-07-25" },
];

const PASSWORD = "Nexora@2025";

// ─── Helpers ────────────────────────────────────────────────
const today = new Date();
const dateStr = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return dateStr(d); };
const tsAgo   = (n, h, m) => { const d = new Date(today); d.setDate(d.getDate() - n); d.setHours(h, m, 0, 0); return d.toISOString(); };

async function run() {
  console.log("\n╔══════════════════════════════════════════╗");
  console.log("║   NEXORA — Employee Seed Script          ║");
  console.log("╚══════════════════════════════════════════╝\n");

  // ── Get admin UUID ──
  const { data: { users: allUsers } } = await supabaseAdmin.auth.admin.listUsers();
  const adminUser = allUsers.find(u => u.app_metadata?.role === "admin");
  if (!adminUser) { console.error("Admin user not found. Run setup-admin.js first."); process.exit(1); }
  const ADMIN_ID = adminUser.id;
  console.log(`Admin: ${adminUser.email} (${ADMIN_ID})\n`);

  const createdEmployees = [];

  // ══════════════════════════════════════════════
  //  STEP 1 — Auth + Employee records
  // ══════════════════════════════════════════════
  console.log("── Step 1: Creating Auth accounts & employee records ──");

  for (const emp of EMPLOYEES) {
    // Check if auth user already exists
    const existing = allUsers.find(u => u.email === emp.email);
    let authId = existing?.id;

    if (existing) {
      // Update metadata + password
      await supabaseAdmin.auth.admin.updateUserById(authId, {
        password: PASSWORD,
        app_metadata: { role: "employee", employee_id: emp.id },
        email_confirm: true,
      });
      console.log(`  ↻  Auth updated : ${emp.email}`);
    } else {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: emp.email,
        password: PASSWORD,
        email_confirm: true,
        app_metadata: { role: "employee", employee_id: emp.id },
      });
      if (error) { console.error(`  ✗  Auth failed  : ${emp.email} — ${error.message}`); continue; }
      authId = data.user.id;
      console.log(`  ✓  Auth created : ${emp.email}`);
    }

    // Upsert employee DB record
    const { data: empRow, error: empErr } = await supabaseAdmin
      .from("employees")
      .upsert({
        employee_id:   emp.id,
        full_name:     emp.name,
        email:         emp.email,
        department:    emp.dept,
        designation:   emp.desig,
        gender:        emp.gender,
        phone:         emp.phone,
        joining_date:  emp.joining,
        status:        "active",
        auth_user_id:  authId,
        created_by:    ADMIN_ID,
        updated_at:    new Date().toISOString(),
      }, { onConflict: "employee_id" })
      .select("id, employee_id, full_name")
      .single();

    if (empErr) { console.error(`  ✗  DB failed    : ${emp.id} — ${empErr.message}`); continue; }

    createdEmployees.push({ ...emp, dbId: empRow.id, authId });
    console.log(`  ✓  DB record    : ${empRow.employee_id} — ${empRow.full_name} (${empRow.id})`);
  }

  if (createdEmployees.length === 0) { console.error("\nNo employees created. Exiting."); process.exit(1); }
  console.log(`\n  ${createdEmployees.length} employees ready.\n`);

  // ══════════════════════════════════════════════
  //  STEP 2 — Attendance (last 7 days)
  // ══════════════════════════════════════════════
  console.log("── Step 2: Seeding attendance records ──");

  const attendanceRows = [];
  for (const emp of createdEmployees) {
    for (let d = 6; d >= 0; d--) {
      const date = daysAgo(d);
      const dayOfWeek = new Date(date).getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends

      const checkIn  = tsAgo(d, 9,  Math.floor(Math.random() * 15));
      const checkOut = d === 0 ? null : tsAgo(d, 17, Math.floor(Math.random() * 30) + 15);

      attendanceRows.push({
        employee_id:     emp.dbId,
        attendance_date: date,
        check_in:        checkIn,
        check_out:       checkOut,
        status:          "present",
      });
    }
  }

  const { error: attErr } = await supabaseAdmin
    .from("attendance")
    .upsert(attendanceRows, { onConflict: "employee_id,attendance_date" });
  if (attErr) console.error(`  ✗  Attendance: ${attErr.message}`);
  else console.log(`  ✓  ${attendanceRows.length} attendance records seeded.\n`);

  // ══════════════════════════════════════════════
  //  STEP 3 — Leave Requests
  // ══════════════════════════════════════════════
  console.log("── Step 3: Seeding leave requests ──");

  const leaveTypes  = ["Casual Leave", "Sick Leave", "Annual Leave", "Emergency Leave"];
  const leaveStatus = ["pending", "approved", "rejected", "pending", "approved"];
  const leaveRows   = [];

  createdEmployees.forEach((emp, i) => {
    leaveRows.push({
      employee_id: emp.dbId,
      leave_type:  leaveTypes[i % leaveTypes.length],
      start_date:  daysAgo(14 - i),
      end_date:    daysAgo(12 - i),
      reason:      `${leaveTypes[i % leaveTypes.length]} — personal commitment.`,
      status:      leaveStatus[i % leaveStatus.length],
      reviewed_at: leaveStatus[i % leaveStatus.length] !== "pending" ? new Date().toISOString() : null,
      updated_at:  new Date().toISOString(),
    });
  });

  const { error: leaveErr } = await supabaseAdmin.from("leave_requests").insert(leaveRows);
  if (leaveErr) console.error(`  ✗  Leave: ${leaveErr.message}`);
  else console.log(`  ✓  ${leaveRows.length} leave requests seeded.\n`);

  // ══════════════════════════════════════════════
  //  STEP 4 — Salary Records (current month)
  // ══════════════════════════════════════════════
  console.log("── Step 4: Seeding salary records ──");

  const salaryMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
  const baseSalaries = [65000, 55000, 50000, 45000, 60000, 42000, 70000, 40000, 58000, 72000];

  const salaryRows = createdEmployees.map((emp, i) => {
    const basic      = baseSalaries[i];
    const allowances = Math.round(basic * 0.2);
    const bonus      = i % 3 === 0 ? 5000 : 0;
    const deductions = Math.round(basic * 0.1);
    const net        = basic + allowances + bonus - deductions;
    return {
      employee_id:     emp.dbId,
      salary_month:    salaryMonth,
      basic_salary:    basic,
      allowances,
      bonus,
      deductions,
      net_salary:      net,
      currency:        "INR",
      payment_status:  i < 5 ? "paid" : "pending",
      paid_at:         i < 5 ? new Date().toISOString() : null,
      notes:           `Salary for ${new Date(salaryMonth).toLocaleString("en-IN", { month: "long", year: "numeric" })}`,
    };
  });

  const { error: salErr } = await supabaseAdmin
    .from("salary_records")
    .upsert(salaryRows, { onConflict: "employee_id,salary_month" });
  if (salErr) console.error(`  ✗  Salary: ${salErr.message}`);
  else console.log(`  ✓  ${salaryRows.length} salary records seeded.\n`);

  // ══════════════════════════════════════════════
  //  STEP 5 — Projects + Tasks (2 projects, 5 employees each)
  // ══════════════════════════════════════════════
  console.log("── Step 5: Seeding projects & tasks ──");

  const projects = [
    {
      project_name: "Nexora Portal Redesign",
      description:  "Redesign the customer-facing portal with modern UI and improved UX.",
      start_date:   daysAgo(10),
      deadline:     daysAgo(-20),
      employees:    createdEmployees.slice(0, 5),
    },
    {
      project_name: "Payroll Automation System",
      description:  "Automate monthly payroll processing, tax calculations and payslip generation.",
      start_date:   daysAgo(7),
      deadline:     daysAgo(-14),
      employees:    createdEmployees.slice(5, 10),
    },
  ];

  const taskTitles = [
    ["Requirements gathering", "UI wireframe design", "Component development", "API integration", "Testing & QA"],
    ["Payroll logic design",   "Tax module coding",   "Database schema setup", "Report generation", "UAT & sign-off"],
  ];

  for (let pi = 0; pi < projects.length; pi++) {
    const proj = projects[pi];

    // Insert project (one per assigned employee for visibility)
    for (let ei = 0; ei < proj.employees.length; ei++) {
      const emp = proj.employees[ei];

      const { data: projectRow, error: projErr } = await supabaseAdmin
        .from("projects")
        .insert({
          project_name:         proj.project_name,
          description:          proj.description,
          assigned_team:        emp.id,
          assigned_employee_id: emp.dbId,
          start_date:           proj.start_date,
          deadline:             proj.deadline,
          progress:             0,
          status:               "Delayed",
          created_by:           ADMIN_ID,
          updated_at:           new Date().toISOString(),
        })
        .select("id")
        .single();

      if (projErr) { console.error(`  ✗  Project insert: ${projErr.message}`); continue; }

      // Insert task for this employee
      const title = taskTitles[pi][ei] || `Task ${ei + 1}`;
      const deadline = daysAgo(-(ei + 1));
      const isCompleted = ei < 2;

      const { error: taskErr } = await supabaseAdmin.from("tasks").insert({
        title,
        description:  `${title} for ${proj.project_name}.`,
        employee_id:  emp.dbId,
        assigned_by:  ADMIN_ID,
        priority:     ei === 0 ? "high" : ei === 1 ? "medium" : "low",
        status:       isCompleted ? "completed" : "pending",
        deadline,
        project_id:   projectRow.id,
        day_number:   ei + 1,
        completed_at: isCompleted ? new Date().toISOString() : null,
        updated_at:   new Date().toISOString(),
      });

      if (taskErr) console.error(`  ✗  Task insert: ${taskErr.message}`);
      else console.log(`  ✓  ${emp.id} → "${title}" (${isCompleted ? "completed" : "pending"})`);

      // Update project progress
      const progress = isCompleted ? 40 : 0;
      await supabaseAdmin.from("projects")
        .update({ progress, status: progress >= 40 ? "On Track" : "Delayed", updated_at: new Date().toISOString() })
        .eq("id", projectRow.id);
    }
  }

  // ══════════════════════════════════════════════
  //  STEP 6 — Announcements
  // ══════════════════════════════════════════════
  console.log("\n── Step 6: Seeding announcements ──");

  const announcements = [
    { title: "Welcome to Nexora!",            message: "We are excited to have all team members onboard. Let's build something great together.",        category: "General" },
    { title: "December Salary Processing",    message: "December salaries will be processed by 28th. Please verify your bank details in the system.",    category: "General" },
    { title: "Annual Leave Policy Update",    message: "Effective January, annual leave quota increases to 18 days. Apply through the Leave Management module.", category: "General" },
    { title: "Office Hours — Christmas Week", message: "Office will operate 10 AM – 4 PM from Dec 23–27. Work from home permitted on Dec 24 and 26.",    category: "General" },
  ];

  const { error: annErr } = await supabaseAdmin.from("announcements").insert(
    announcements.map(a => ({ ...a, is_published: true }))
  );
  if (annErr) console.error(`  ✗  Announcements: ${annErr.message}`);
  else console.log(`  ✓  ${announcements.length} announcements created.\n`);

  // ══════════════════════════════════════════════
  //  FINAL SUMMARY
  // ══════════════════════════════════════════════
  console.log("\n╔══════════════════════════════════════════════════════════════╗");
  console.log("║               NEXORA — SEED COMPLETE ✅                     ║");
  console.log("╠══════════════════════════════════════════════════════════════╣");
  console.log("║  ADMIN LOGIN                                                 ║");
  console.log(`║  Email    : ${adminUser.email.padEnd(48)}║`);
  console.log("║  Password : Nexora@2025                                      ║");
  console.log("╠══════════════════════════════════════════════════════════════╣");
  console.log("║  EMPLOYEE LOGINS  (all use password: Nexora@2025)            ║");
  console.log("╠══════════╦═══════════════════════╦════════════════════════════╣");
  console.log("║ ID       ║ Name                  ║ Department                 ║");
  console.log("╠══════════╬═══════════════════════╬════════════════════════════╣");
  for (const emp of createdEmployees) {
    const id   = emp.id.padEnd(8);
    const name = emp.name.padEnd(21);
    const dept = emp.dept.padEnd(26);
    console.log(`║ ${id} ║ ${name} ║ ${dept} ║`);
  }
  console.log("╠══════════╩═══════════════════════╩════════════════════════════╣");
  console.log("║  Password for ALL employees: Nexora@2025                     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
