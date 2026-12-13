
import nodemailer from "nodemailer";
import PDFDocument from "pdfkit";

const transporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

// Escape user data before inserting into HTML.
function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Existing general-purpose email function — preserve.
export async function sendCustomerEmail({
  to,
  subject,
  message,
}) {
  const mailer = transporter();

  const result = await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text: message,
  });

  console.log("Email sent successfully:", result.messageId);
  return result;
}

// Employee onboarding email — fixed template, NO AI.
export async function sendEmployeeOnboardingEmail({
  to,
  fullName,
  employeeId,
  department,
  designation,
  passwordSetupUrl,
}) {
  if (!to || !fullName || !employeeId || !passwordSetupUrl) {
    throw new Error("Missing required employee onboarding email details.");
  }

  const safeName = escapeHtml(fullName);
  const safeEmployeeId = escapeHtml(employeeId);
  const safeDepartment = escapeHtml(department || "Not assigned");
  const safeDesignation = escapeHtml(designation || "Not assigned");
  const safeUrl = escapeHtml(passwordSetupUrl);

  const subject = "Welcome to Nexora — Your Employee Account";

  const text = `
Hello ${fullName},

Welcome to Nexora!

Your employee account has been created by your administrator.

EMPLOYEE DETAILS
Employee ID: ${employeeId}
Department: ${department || "Not assigned"}
Designation: ${designation || "Not assigned"}

To activate your account and create your password, please use this secure link:

${passwordSetupUrl}

After setting your password, you can sign in to the Nexora Employee Portal using your Employee ID and password.

If you were not expecting this email, please contact your company administrator.

Regards,
Nexora Administration
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to Nexora</title>
</head>

<body style="margin:0;padding:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#172033;">

  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your Nexora employee account has been created.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
    style="background:#f3f6fb;padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
          style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;">

          <tr>
            <td style="background:#1749c8;padding:28px 32px;color:#ffffff;">
              <div style="font-size:24px;font-weight:700;letter-spacing:-0.5px;">
                Nexora
              </div>
              <div style="margin-top:6px;font-size:13px;color:#dbe7ff;">
                Office Automation Platform
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:32px;">

              <div style="font-size:13px;font-weight:700;color:#2457d6;letter-spacing:1px;">
                EMPLOYEE ACCOUNT ACTIVATION
              </div>

              <h1 style="margin:12px 0 16px;font-size:26px;line-height:1.35;color:#172033;">
                Welcome, ${safeName}!
              </h1>

              <p style="margin:0;font-size:15px;line-height:1.8;color:#526078;">
                Your employee account has been created successfully.
                You are now invited to access your company workspace through
                the Nexora Employee Portal.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                style="margin-top:24px;background:#f7f9fc;border:1px solid #e5eaf2;border-radius:10px;">
                <tr>
                  <td colspan="2" style="padding:16px 18px 8px;font-size:14px;font-weight:700;color:#172033;">
                    Your Employee Details
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Employee ID</td>
                  <td style="padding:10px 18px;font-size:14px;font-weight:700;color:#1749c8;text-align:right;">
                    ${safeEmployeeId}
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Department</td>
                  <td style="padding:10px 18px;font-size:14px;color:#172033;text-align:right;">
                    ${safeDepartment}
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Designation</td>
                  <td style="padding:10px 18px;font-size:14px;color:#172033;text-align:right;">
                    ${safeDesignation}
                  </td>
                </tr>
              </table>

              <div style="margin-top:28px;padding:22px;background:#eef4ff;border-radius:10px;text-align:center;">
                <h2 style="margin:0 0 10px;font-size:18px;color:#172033;">
                  Create Your Password
                </h2>

                <p style="margin:0 0 20px;font-size:13px;line-height:1.7;color:#526078;">
                  Click the button below to securely create your password
                  and activate your employee account.
                </p>

                <a href="${safeUrl}"
                  style="display:inline-block;padding:14px 26px;background:#2457d6;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                  Set Your Password
                </a>

                <p style="margin:18px 0 0;font-size:11px;line-height:1.6;color:#667085;">
                  If the button does not work, copy and paste the link below into your browser:
                </p>

                <p style="margin:10px 0 0;font-size:11px;line-height:1.6;word-break:break-all;">
                  <a href="${safeUrl}" style="color:#2457d6;">${safeUrl}</a>
                </p>
              </div>

              <p style="margin:24px 0 0;font-size:13px;line-height:1.7;color:#526078;">
                After setting your password, return to the login page and sign in
                using your Employee ID and password.
              </p>

              <p style="margin:18px 0 0;font-size:12px;line-height:1.7;color:#8a94a6;">
                If you did not expect this account invitation, please contact your
                administrator. Do not share your password or account setup link.
              </p>

            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px;background:#f7f9fc;border-top:1px solid #e5eaf2;text-align:center;">
              <p style="margin:0;font-size:12px;color:#667085;">
                Nexora · Secure Company Workspace
              </p>
              <p style="margin:8px 0 0;font-size:11px;color:#98a2b3;">
                This is an automated account notification. Please do not reply directly to this email.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const mailer = transporter();

  const result = await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  console.log("Employee onboarding email sent:", result.messageId);
  return result;
}

// Notification email when an existing employee's email is changed.
export async function sendEmployeeEmailChangedEmail({
  to,
  fullName,
  employeeId,
  department,
  designation,
}) {
  if (!to || !fullName || !employeeId) {
    throw new Error("Missing required employee email-change details.");
  }

  const safeName = escapeHtml(fullName);
  const safeEmployeeId = escapeHtml(employeeId);
  const safeEmail = escapeHtml(to);
  const safeDepartment = escapeHtml(department || "Not assigned");
  const safeDesignation = escapeHtml(designation || "Not assigned");

  const subject = "Nexora — Employee Account Email Updated";

  const text = `
Hello ${fullName},

Your registered email address for your Nexora employee account has been updated by your administrator.

UPDATED ACCOUNT DETAILS
Employee ID: ${employeeId}
New registered email: ${to}
Department: ${department || "Not assigned"}
Designation: ${designation || "Not assigned"}

Your existing password has not been changed.

You should use your Employee ID and existing password to access the Employee Portal.

If you did not expect this change, please contact your company administrator immediately.

Regards,
Nexora Administration
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Email Address Updated</title>
</head>

<body style="margin:0;padding:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#172033;">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
    style="background:#f3f6fb;padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
          style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;">

          <tr>
            <td style="background:#1749c8;padding:28px 32px;color:#ffffff;">
              <div style="font-size:24px;font-weight:700;">
                Nexora
              </div>
              <div style="margin-top:6px;font-size:13px;color:#dbe7ff;">
                Office Automation Platform
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:32px;">

              <div style="font-size:13px;font-weight:700;color:#2457d6;letter-spacing:1px;">
                ACCOUNT UPDATE NOTIFICATION
              </div>

              <h1 style="margin:12px 0 16px;font-size:25px;line-height:1.35;color:#172033;">
                Your registered email has been updated
              </h1>

              <p style="margin:0;font-size:15px;line-height:1.8;color:#526078;">
                Hello ${safeName}, your administrator has updated the registered
                email address associated with your Nexora employee account.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                style="margin-top:24px;background:#f7f9fc;border:1px solid #e5eaf2;border-radius:10px;">
                <tr>
                  <td colspan="2" style="padding:16px 18px 8px;font-size:14px;font-weight:700;color:#172033;">
                    Updated Employee Details
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Employee ID</td>
                  <td style="padding:10px 18px;font-size:14px;font-weight:700;color:#1749c8;text-align:right;">
                    ${safeEmployeeId}
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">New Email</td>
                  <td style="padding:10px 18px;font-size:14px;color:#172033;text-align:right;word-break:break-word;">
                    ${safeEmail}
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Department</td>
                  <td style="padding:10px 18px;font-size:14px;color:#172033;text-align:right;">
                    ${safeDepartment}
                  </td>
                </tr>

                <tr>
                  <td style="padding:10px 18px;font-size:13px;color:#667085;">Designation</td>
                  <td style="padding:10px 18px;font-size:14px;color:#172033;text-align:right;">
                    ${safeDesignation}
                  </td>
                </tr>
              </table>

              <div style="margin-top:24px;padding:20px;background:#eef4ff;border-radius:10px;">
                <h2 style="margin:0 0 10px;font-size:17px;color:#172033;">
                  Your password remains unchanged
                </h2>
                <p style="margin:0;font-size:13px;line-height:1.8;color:#526078;">
                  You do not need to create a new password. Continue signing in
                  with your Employee ID and your existing password.
                </p>
              </div>

              <p style="margin:24px 0 0;font-size:13px;line-height:1.8;color:#526078;">
                If you did not expect this change, contact your company administrator
                immediately.
              </p>

            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px;background:#f7f9fc;border-top:1px solid #e5eaf2;text-align:center;">
              <p style="margin:0;font-size:12px;color:#667085;">
                Nexora · Secure Company Workspace
              </p>
              <p style="margin:8px 0 0;font-size:11px;color:#98a2b3;">
                Automated account notification. Please do not reply directly.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const mailer = transporter();

  const result = await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  console.log("Employee email-change notification sent:", result.messageId);
  return result;
}

// NEW: Generate and email an employee Offer Letter PDF.


export async function sendOfferLetterEmail({
  to,
  fullName,
  employeeId,
  department,
  designation,
  salary,
  joiningDate,
  shiftTiming = "9:00 AM – 6:00 PM",
  companyName = "Nexora",
}) {
  if (!to || !fullName || !employeeId || !designation || !salary || !joiningDate) {
    throw new Error("Missing required offer letter details.");
  }

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 45, bottom: 45, left: 48, right: 48 },
    bufferPages: true,
  });

  const chunks = [];

  const pdfBuffer = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const blue = "#173B70";
  const lightBlue = "#EAF1FA";
  const dark = "#243247";
  const muted = "#66758A";
  const line = "#DCE4EF";

  const pageWidth = doc.page.width;
  const left = 48;
  const right = pageWidth - 48;
  const contentWidth = right - left;

  // BLUE HEADER
  doc.rect(0, 0, pageWidth, 145).fill(blue);

  doc
    .font("Helvetica-Bold")
    .fontSize(25)
    .fillColor("#FFFFFF")
    .text(companyName, left, 35);

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#DCE8F8")
    .text("PROFESSIONAL EMPLOYMENT OFFER", left, 70);

  doc
    .font("Helvetica-Bold")
    .fontSize(22)
    .fillColor("#FFFFFF")
    .text("LETTER OF OFFER", left, 96);

  // OFFER DATE
  const offerDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(muted)
    .text(`Offer Date: ${offerDate}`, left, 166, {
      width: contentWidth,
      align: "right",
    });

  // GREETING
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(dark)
    .text(`Dear ${fullName},`, left, 205);

  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(dark)
    .text(
      `We are pleased to offer you an employment opportunity with ${companyName}. We believe your skills and experience will be a valuable addition to our team.`,
      left,
      232,
      {
        width: contentWidth,
        lineGap: 5,
        align: "justify",
      }
    );

  // EMPLOYMENT DETAILS SECTION
  let y = 310;

  doc
    .roundedRect(left, y, contentWidth, 30, 5)
    .fill(lightBlue);

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(blue)
    .text("EMPLOYMENT DETAILS", left + 12, y + 10);

  y += 48;

  const details = [
    ["Employee Name", fullName],
    ["Employee ID", employeeId],
    ["Department", department || "Not specified"],
    ["Designation", designation],
    ["Annual / Monthly Salary", String(salary)],
    ["Joining Date", joiningDate],
    ["Shift Timing", shiftTiming],
  ];

  for (const [label, value] of details) {
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(muted)
      .text(label, left + 5, y, { width: 170 });

    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(dark)
      .text(String(value), left + 180, y, {
        width: contentWidth - 185,
      });

    y += 31;

    doc
      .moveTo(left, y - 10)
      .lineTo(right, y - 10)
      .lineWidth(0.6)
      .strokeColor(line)
      .stroke();
  }

  // TERMS AND CONDITIONS
  y += 18;

  doc
    .roundedRect(left, y, contentWidth, 30, 5)
    .fill(lightBlue);

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(blue)
    .text("TERMS AND CONDITIONS", left + 12, y + 10);

  y += 45;

  const terms = [
    "Your employment will be subject to the company's policies and procedures.",
    "You are expected to maintain professional conduct and confidentiality.",
    "Your role and responsibilities will be communicated by your reporting manager.",
    "Please confirm your acceptance of this offer with the company.",
  ];

  doc.font("Helvetica").fontSize(9).fillColor(dark);

  for (const term of terms) {
    doc
      .circle(left + 5, y + 5, 2)
      .fill(blue);

    doc.text(term, left + 16, y, {
      width: contentWidth - 20,
      lineGap: 3,
    });

    y += 31;
  }

  // CLOSING
  y += 12;

  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(dark)
    .text("We look forward to welcoming you to our team.", left, y);

  y += 35;

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(muted)
    .text("Sincerely,", left, y);

  y += 28;

  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(blue)
    .text(`${companyName} – Human Resources`, left, y);

  // FOOTER
  const footerY = doc.page.height - 48;

  doc
    .moveTo(left, footerY - 12)
    .lineTo(right, footerY - 12)
    .lineWidth(0.7)
    .strokeColor(line)
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(muted)
    .text(`${companyName} | Official Employment Offer Letter`, left, footerY);

  doc.end();

  const attachmentBuffer = await pdfBuffer;

  const transporterInstance = transporter();

  await transporterInstance.sendMail({
    from: `"${companyName}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `${companyName} - Employment Offer Letter`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#243247;max-width:600px;margin:auto;">
        <div style="background:#173B70;padding:24px;color:white;">
          <h2 style="margin:0;">${escapeHtml(companyName)}</h2>
          <p style="margin:8px 0 0;">Employment Offer Letter</p>
        </div>
        <div style="padding:24px;border:1px solid #DCE4EF;">
          <p>Dear ${escapeHtml(fullName)},</p>
          <p>Congratulations! We are pleased to share your employment offer with ${escapeHtml(companyName)}.</p>
          <p>Please find your official offer letter attached as a PDF.</p>
          <p>We look forward to welcoming you to our team.</p>
          <p>Regards,<br><strong>${escapeHtml(companyName)} – Human Resources</strong></p>
        </div>
      </div>
    `,
    attachments: [
      {
        filename: `Nexora_Offer_Letter_${employeeId}.pdf`,
        content: attachmentBuffer,
        contentType: "application/pdf",
      },
    ],
  });

  return {
    success: true,
    message: "Offer letter sent successfully.",
  };
}
