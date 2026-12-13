# Nexora – AI-Powered Office Automation & Employee Management Platform

Nexora is an AI-powered office automation and employee management platform designed to simplify organizational operations, automate repetitive administrative tasks, and improve workplace productivity.

The platform provides a centralized environment where administrators can manage employees, process requests, assign tasks, monitor attendance, manage salary records, publish announcements, and automate workflows.

Nexora combines modern web technologies with AI capabilities to make office management more efficient, organized, and accessible.

---

## Project Overview

Nexora is designed with two primary user environments:

### 1. Admin Portal

The Admin Portal provides centralized control over employee management and organizational operations.

Administrators can:

- View organizational statistics through the dashboard.
- Create and manage employee accounts.
- Manage employee information and department assignments.
- Monitor and process employee requests.
- View request history and update request statuses.
- Assign and manage employee tasks.
- Manage attendance information.
- Maintain employee salary records.
- Create and manage projects.
- Publish company announcements.
- Configure application settings.
- Monitor activity logs.
- Manage automated workflows.

### 2. Employee Portal

The Employee Portal provides employees with their own dedicated workspace.

Employees can:

- Log in using their Employee ID and password.
- View their personal dashboard.
- Access their employee profile.
- Check in and check out.
- View assigned tasks and deadlines.
- Submit and track requests.
- View salary information and salary records.
- Read company announcements.
- Access relevant employee information.

Employee access is restricted according to their assigned role and permissions.

---

## Key Features

### AI-Powered Request Management

- Create and manage employee requests.
- AI-based request classification.
- Automatic urgency detection.
- AI-generated request summaries.
- Suggested responses for administrators.
- Request status tracking.
- Employee-specific request history.

### Employee Management

- Create employee accounts.
- Assign unique Employee IDs.
- Store employee profile information.
- Manage departments and designations.
- Send employee onboarding and password setup emails.
- Role-based employee access.

### Attendance Management

- Employee check-in and check-out.
- Attendance status tracking.
- Attendance records management.

### Task Management

- Assign tasks to employees.
- Track task status.
- Monitor task deadlines.
- View employee-specific tasks.

### Salary Management

- Maintain employee salary records.
- Access salary information through the employee portal.

### Project Management

- Create and manage projects.
- Assign projects to employees.
- Set project deadlines.
- Monitor project progress and status.

### Announcement Management

- Publish company announcements.
- Organize announcements by categories.
- Display published announcements to employees.

### Workflow Automation

Nexora supports workflow-based office automation for processes such as:

- Request processing.
- Email classification.
- Invoice extraction.
- Urgent request detection.

### Activity Logs

- Monitor administrative activities.
- Maintain operational activity records.

---

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide React

### Backend

- Node.js
- Express.js
- JavaScript

### Database & Authentication

- Supabase
- PostgreSQL
- Supabase Authentication
- Row Level Security (RLS)

### Artificial Intelligence

- Google Gemini API

### Automation

- n8n (workflow automation integration)

### Email

- Nodemailer
- SMTP

---

## System Architecture

The application follows a frontend-backend architecture.

```text
                 NEXORA PLATFORM
                       |
          +------------+------------+
          |                         |
      ADMIN PORTAL              EMPLOYEE PORTAL
          |                         |
          +------------+------------+
                       |
                REACT FRONTEND
                       |
                 EXPRESS API
                       |
          +------------+------------+
          |            |            |
       SUPABASE      GEMINI       EMAIL
       DATABASE       AI          SMTP
          |
     AUTHENTICATION
          |
    EMPLOYEE DATA
```

---

## Project Structure

The project contains frontend and backend application components.

```text
Nexora/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── lib/
│   │   └── ...
│   ├── public/
│   ├── .env
│   └── package.json
│
├── backend/
│   ├── server.js
│   ├── .env
│   └── package.json
│
├── .gitignore
└── README.md
```

*Note: Adjust the folder names to match the actual repository structure.*

---

## Environment Variables

Nexora requires separate environment configurations for the frontend and backend.

Never commit actual environment files or secret credentials to GitHub.

### 1. Frontend Environment Configuration

Create a `.env` file inside the frontend project directory.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase public/anon key used by the frontend |

### 2. Backend Environment Configuration

Create a separate `.env` file inside the backend project directory.

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
SUPABASE_ANON_KEY=your_supabase_anon_key

GEMINI_API_KEY=your_google_gemini_api_key

ADMIN_EMAIL=your_admin_email

EMAIL_USER=your_email_address
EMAIL_PASS=your_email_app_password
```



| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `FRONTEND_URL` | Frontend URL used for redirects and email links |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server-side Supabase key |
| `SUPABASE_ANON_KEY` | Supabase public/anon key, if used by the backend |
| `GEMINI_API_KEY` | Google Gemini API key for AI features |
| `ADMIN_EMAIL` | Authorized administrator email |
| `EMAIL_USER` | Email account used for sending emails |
| `EMAIL_PASS` | Email app password or SMTP credential |


**Important:** These are example variable names. Keep only the variables actually referenced by your application code. If your backend uses different SMTP variable names, update this documentation accordingly.

---

## Installation & Setup

### Prerequisites

Install the following before running Nexora:

- Node.js
- npm
- Git
- Supabase account
- Google Gemini API key

### Step 1 – Clone the Repository

```bash
git clone https://github.com/ridhuragavan/Nexora.git
cd Nexora
```

### Step 2 – Install Frontend Dependencies

Open a terminal inside the frontend directory:

```bash
cd frontend
npm install
```

Configure the frontend `.env` file before starting the application.

### Step 3 – Install Backend Dependencies

Open another terminal:

```bash
cd backend
npm install
```

Configure the backend `.env` file before starting the server.

### Step 4 – Start the Backend

```bash
npm start
```

The backend runs on:

```text
http://localhost:5000
```

Use the appropriate start command defined in your backend `package.json`.

### Step 5 – Start the Frontend

Open another terminal inside the frontend directory:

```bash
npm run dev -- --port 5173
```

The frontend runs on:

```text
http://localhost:5173
```

---

## Authentication & Security

Nexora uses Supabase Authentication for account management.

- Separate administrator and employee access.
- Role-based access control.
- Employee authentication using Employee ID and password.
- Employee password setup through email links.
- Server-side authentication verification.
- Protected backend API routes.
- Supabase database security policies.

### Security Best Practices

- Never expose the Supabase service role key in frontend code.
- Never upload `.env` files to GitHub.
- Never publish Gemini API keys or email credentials.
- Keep administrator credentials private.
- Configure appropriate Supabase Row Level Security policies.
- Validate and authorize requests on the backend.

---

## AI & Workflow Automation

Nexora integrates AI capabilities to support office operations.

Google Gemini can be used for:

- Request classification.
- Urgency identification.
- Request summarization.
- Suggested response generation.

Workflow automation can support repetitive office processes through configured workflows and n8n integrations.

---

## Future Enhancements

Potential future improvements include:

- Advanced AI office assistant.
- More automated employee onboarding.
- Advanced analytics and reporting.
- Expanded workflow integrations.
- Enhanced notification management.
- Additional employee self-service features.

---

## Project Information

**Project Name:** Nexora

**Category:** AI-Powered Office Automation & Employee Management

**Architecture:** Frontend + Backend

**Database:** Supabase PostgreSQL

**AI Integration:** Google Gemini

**Automation:** Workflow-based automation

---

## License

This project is currently maintained as a private project. Licensing and distribution terms can be added when the project is published for public use.

---

**Nexora – Simplifying Work. Empowering People.**
