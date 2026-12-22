/**
 * The HTML body of the sign-in code email: the "Launch" look picked in #134
 * (see docs/design-decisions.md). Email clients need layout tables and
 * styles written into each element, so this is one template string rather
 * than anything shared with the app's CSS.
 */

/** Where the sign-in page lives, with the email and code in the fragment. */
export function signInLink(origin: string, email: string, otp: string): string {
  // The fragment never reaches a server, so the code stays out of access
  // logs and Referer headers. The page only fills it in: a mail scanner that
  // follows the link can't spend the code (docs/adr/0001).
  return `${origin}/login#${new URLSearchParams({ email, code: otp })}`;
}

export function signInHtml(origin: string, email: string, otp: string): string {
  const link = escapeHtml(signInLink(origin, email, otp));
  const site = escapeHtml(origin);
  const host = escapeHtml(new URL(origin).host);
  const code = escapeHtml(otp);
  const year = new Date().getUTCFullYear();

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>Your Dreamport sign-in code</title>
    <link href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@700;800&family=Nunito:wght@400;700&display=swap" rel="stylesheet" />
    <style>
      body { margin: 0; padding: 0; background: #f1f3f7; }
      @media (max-width: 620px) {
        .pad { padding-left: 24px !important; padding-right: 24px !important; }
        .h1 { font-size: 40px !important; }
        .code { font-size: 44px !important; letter-spacing: 7px !important; }
        .codecell { padding: 18px 20px !important; }
      }
    </style>
  </head>
  <body style="margin: 0; padding: 0; background: #f1f3f7">
    <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all">
      Your Dreamport code is ${code}. It expires in 60 minutes.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f3f7" style="background: #f1f3f7">
      <tr>
        <td align="center" style="padding: 24px 0">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width: 100%; max-width: 600px; background: #ffffff">
            <tr>
              <td class="pad" bgcolor="#070b18" style="background: #070b18; padding: 18px 40px; font-family: 'Funnel Display', Helvetica, Arial, sans-serif; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; color: #ffffff">
                Dreamport
              </td>
            </tr>
            <tr>
              <td style="padding: 0; line-height: 0; font-size: 0">
                <img src="${site}/email/launch.jpg" width="600" alt="A rocket lifting off its launch pad" style="display: block; width: 100%; height: auto; border: 0" />
              </td>
            </tr>
            <tr>
              <td class="pad h1" style="padding: 40px 40px 8px; font-family: 'Funnel Display', Helvetica, Arial, sans-serif; font-size: 52px; line-height: 0.95; font-weight: 800; letter-spacing: -2px; color: #070b18">
                Cleared for liftoff.
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding: 12px 40px 28px; font-family: Nunito, Helvetica, Arial, sans-serif; font-size: 18px; line-height: 1.55; color: #070b18">
                Here’s your code to sign in to Dreamport. Type it on the sign-in page, or tap the button to sign in right here.
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding: 0 40px">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td class="codecell" bgcolor="#8fdcff" style="background: #8fdcff; border-radius: 6px; padding: 20px 32px">
                      <span class="code" style="font-family: 'Funnel Display', Helvetica, Arial, sans-serif; font-size: 56px; line-height: 1; font-weight: 800; letter-spacing: 10px; color: #070b18">${code}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding: 24px 40px 0">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td bgcolor="#070b18" style="background: #070b18; border-radius: 6px">
                      <a href="${link}" style="display: inline-block; padding: 14px 28px; font-family: Nunito, Helvetica, Arial, sans-serif; font-size: 17px; line-height: 1.2; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 6px">Sign in to Dreamport</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding: 20px 40px 44px; font-family: Nunito, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 1.55; color: #595d68">
                It works once and expires in 60&nbsp;minutes. Didn’t try to sign in? Ignore this email.
              </td>
            </tr>
            <tr>
              <td class="pad" bgcolor="#070b18" style="background: #070b18; padding: 32px 40px 36px">
                <div style="font-family: 'Funnel Display', Helvetica, Arial, sans-serif; font-size: 26px; line-height: 1.05; font-weight: 700; letter-spacing: -0.8px; color: #ffffff">
                  Keep dreaming, keep building.
                </div>
                <div style="padding-top: 12px; font-family: Nunito, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #a9b1c6">
                  <a href="${site}/" style="color: #8fdcff">${host}</a>
                  &nbsp;·&nbsp; © ${year} Dreamport
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
