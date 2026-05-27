import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: SendEmailPayload): Promise<boolean> {
  try {
    if (resend) {
      await resend.emails.send({
        from: "ChaiForms <noreply@chaiforms.com>",
        to,
        subject,
        html,
      });
      console.log(`[Email Service] Sent email to ${to} with subject "${subject}" (via Resend)`);
      return true;
    } else {
      console.log("=========================================");
      console.log(`[MOCK EMAIL SERVICE] Sending Email to: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log(`Body:\n${html.replace(/<[^>]*>/g, " ")}`);
      console.log("=========================================");
      return true;
    }
  } catch (error) {
    console.error(`[Email Service Error] Failed to send email to ${to}:`, error);
    return false;
  }
}

export async function sendSubmissionConfirmationEmail(
  respondentEmail: string,
  formTitle: string,
  answersSummaryHtml: string
) {
  const html = `
    <div style="font-family: sans-serif; padding: 20px; color: #333;">
      <h2 style="color: #6d28d9;">Submission Received!</h2>
      <p>Thank you for filling out <strong>${formTitle}</strong>. Here is a copy of your response answers:</p>
      <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;" />
      ${answersSummaryHtml}
      <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;" />
      <p style="font-size: 0.8em; color: #777;">Powered by ChaiForms Form Builder.</p>
    </div>
  `;
  return sendEmail({
    to: respondentEmail,
    subject: `Response submitted for ${formTitle}`,
    html,
  });
}

export async function sendCreatorNotificationEmail(
  creatorEmail: string,
  formTitle: string,
  answersSummaryHtml: string
) {
  const html = `
    <div style="font-family: sans-serif; padding: 20px; color: #333;">
      <h2 style="color: #6d28d9;">New Submission Alert</h2>
      <p>Your form <strong>${formTitle}</strong> just received a new response submission!</p>
      <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;" />
      <h3>Submitted Data:</h3>
      ${answersSummaryHtml}
      <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;" />
      <p style="font-size: 0.8em; color: #777;">To view full analytics, sign in to your ChaiForms dashboard.</p>
    </div>
  `;
  return sendEmail({
    to: creatorEmail,
    subject: `New submission for ${formTitle}!`,
    html,
  });
}
