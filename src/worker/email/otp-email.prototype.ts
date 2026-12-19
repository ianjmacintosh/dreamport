/**
 * PROTOTYPE — THROWAWAY (#134).
 *
 * Question: What should Dreamport's OTP sign-in email look like so it matches
 * the new Crimson & Sky homepage (#300) and White app palette (#301) while
 * surviving real email clients (Gmail, Apple Mail, Outlook, Yahoo, dark mode)?
 *
 * Five structurally different, table-based, inline-styled HTML email templates,
 * switchable via `?variant=A..E` on `/prototype/otp-email`.
 *
 * Delete this file (or fold the picked template into `sender.ts`) once a
 * design is chosen and recorded in `docs/design-decisions.md`.
 */

import type { OtpEmailType } from "./sender";

export type PrototypeVariantKey = "A" | "B" | "C" | "D" | "E";

export interface OtpEmailSample {
  otp: string;
  to: string;
  type: OtpEmailType;
}

export interface OtpEmailVariant {
  key: PrototypeVariantKey;
  name: string;
  tagline: string;
  homepageCue: string;
  emailQuirks: string;
  renderHtml: (sample: OtpEmailSample) => string;
}

const FONT_HEADING =
  "'Funnel Display', 'Trebuchet MS', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_BODY =
  "'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const COLOR_MIDNIGHT = "#070b18";
const COLOR_SKY = "#8fdcff";
const COLOR_CRIMSON = "#c8102e";
const COLOR_INK = "#2a0610";
const COLOR_BLUSH = "#fff0f2";
const COLOR_BLUSH_MUTED = "#6b3a46";
const COLOR_SURFACE = "#f1f3f7";
const COLOR_BORDER = "#d8dde7";
const COLOR_MUTED = "#595d68";
const COLOR_WHITE = "#ffffff";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function prototypeSubjectFor(type: OtpEmailType): string {
  return type === "sign-in"
    ? "Your Dreamport sign-in code"
    : "Your Dreamport verification code";
}

export function prototypeTextFor(otp: string): string {
  return `Your Dreamport code is ${otp}. It expires in 60 minutes.`;
}

function actionLabelFor(type: OtpEmailType): string {
  return type === "sign-in" ? "Sign-in code" : "Verification code";
}

function headingFor(type: OtpEmailType): string {
  return type === "sign-in" ? "Your sign-in code" : "Your verification code";
}

function introFor(type: OtpEmailType): string {
  return type === "sign-in"
    ? "Enter this code on the sign-in screen to open Dreamport."
    : "Enter this code in Dreamport to verify your email address.";
}

/**
 * Shared XHTML email shell: MSO namespaces, responsive head styles, Google
 * Fonts progressive enhancement (ignored by Outlook, loaded by Apple Mail /
 * iOS Mail / Fastmail), and a padded hidden preheader so inbox snippets show
 * the code cleanly without leaking table chrome.
 */
function wrapEmailDocument(opts: {
  title: string;
  preheader: string;
  bodyBg: string;
  colorScheme: "light" | "light dark";
  extraCss?: string;
  bodyHtml: string;
}): string {
  const preheaderPadding = "&#847;&zwnj;&nbsp;".repeat(42);
  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="${opts.colorScheme}" />
  <meta name="supported-color-schemes" content="${opts.colorScheme}" />
  <title>${escapeHtml(opts.title)}</title>
  <!--[if !mso]><!-->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <!--<![endif]-->
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:AllowPNG/>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: ${opts.bodyBg}; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
    @media only screen and (max-width: 600px) {
      .dp-container { width: 100% !important; max-width: 100% !important; }
      .dp-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .dp-code-big { font-size: 42px !important; letter-spacing: 5px !important; }
      .dp-code-poster { font-size: 46px !important; letter-spacing: 4px !important; }
      .dp-stack { display: block !important; width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; }
      .dp-stack-gap { padding-top: 14px !important; }
    }
    ${opts.extraCss ?? ""}
  </style>
</head>
<body style="margin:0;padding:0;background-color:${opts.bodyBg};font-family:${FONT_BODY};-webkit-font-smoothing:antialiased;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${escapeHtml(opts.preheader)} ${preheaderPadding}
  </div>
  ${opts.bodyHtml}
</body>
</html>`;
}

/**
 * VARIANT A — Midnight Star Chart
 * Full-dark atmospheric email pulled straight from HeroVideo + StarChartFooter
 * + the signed-in Focus Band. Table-placed constellation stars (no remote
 * images to block), elevated midnight panel with a 3px Sky top stripe, huge
 * glowing Sky 6-digit code, and "Keep dreaming, keep building." footer.
 */
function renderVariantA({ otp, type }: OtpEmailSample): string {
  const safeOtp = escapeHtml(otp);
  const subject = prototypeSubjectFor(type);
  const badge = actionLabelFor(type).toUpperCase();

  return wrapEmailDocument({
    title: subject,
    preheader: `Your Dreamport code is ${otp}. It expires in 60 minutes.`,
    bodyBg: COLOR_MIDNIGHT,
    colorScheme: "light dark",
    bodyHtml: `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_MIDNIGHT}" style="background-color:${COLOR_MIDNIGHT};">
    <tr>
      <td align="center" style="padding:36px 16px 44px 16px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="dp-container" style="max-width:560px;margin:0 auto;">

          <!-- Subtle constellation scatter built purely with HTML characters so blocked images never break it -->
          <tr>
            <td style="padding:0 8px 14px 8px;font-family:${FONT_MONO};font-size:11px;line-height:14px;color:#33466e;letter-spacing:4px;" aria-hidden="true">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" style="font-size:10px;color:#314368;letter-spacing:10px;">&#183; &#10022; &#183;</td>
                  <td align="right" style="font-size:10px;color:#4f6fa3;letter-spacing:8px;">&#183; &#183; <span style="color:${COLOR_SKY};">&#10022;</span> &#183;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Wordmark + Sky badge bar -->
          <tr>
            <td style="padding:0 4px 22px 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" valign="middle" style="font-family:${FONT_HEADING};font-size:26px;font-weight:700;line-height:1;letter-spacing:-0.03em;color:${COLOR_WHITE};">
                    Dreamport
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 10px;background-color:#13203d;border:1px solid #28416e;font-family:${FONT_BODY};font-size:11px;font-weight:800;letter-spacing:0.08em;color:${COLOR_SKY};">
                      ${escapeHtml(badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Elevated dark panel with Sky top stripe -->
          <tr>
            <td bgcolor="#0e1529" style="background-color:#0e1529;border:1px solid #223052;border-top:3px solid ${COLOR_SKY};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="dp-pad" style="padding:36px 36px 20px 36px;">
                    <h1 style="margin:0 0 12px 0;font-family:${FONT_HEADING};font-size:32px;font-weight:700;line-height:1.08;letter-spacing:-0.03em;color:${COLOR_WHITE};">
                      ${escapeHtml(headingFor(type))}
                    </h1>
                    <p style="margin:0;font-family:${FONT_BODY};font-size:16px;line-height:1.55;color:#cfd7ea;">
                      ${escapeHtml(introFor(type))}
                    </p>
                  </td>
                </tr>

                <!-- Code well -->
                <tr>
                  <td class="dp-pad" style="padding:8px 36px 24px 36px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#070b18" style="background-color:${COLOR_MIDNIGHT};border:1px solid #2b426b;">
                      <tr>
                        <td align="center" style="padding:26px 16px;">
                          <div class="dp-code-big" style="font-family:${FONT_MONO};font-size:48px;font-weight:700;line-height:1;letter-spacing:10px;color:${COLOR_SKY};padding-left:10px;">
                            ${safeOtp}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Expiry & security details -->
                <tr>
                  <td class="dp-pad" style="padding:0 36px 32px 36px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top:1px solid #1d2945;">
                      <tr>
                        <td style="padding-top:18px;font-family:${FONT_BODY};font-size:14px;line-height:1.55;color:#9eabca;">
                          This code expires in <strong style="color:${COLOR_WHITE};">60 minutes</strong> and can only be used once. If you didn&rsquo;t request this code, you can ignore this email.
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Star Chart Footer echo -->
          <tr>
            <td style="padding:28px 4px 0 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="dp-stack" align="left" valign="bottom" style="font-family:${FONT_HEADING};font-size:20px;font-weight:700;line-height:1.1;letter-spacing:-0.02em;color:${COLOR_WHITE};">
                    Keep dreaming, keep building.
                  </td>
                  <td class="dp-stack dp-stack-gap" align="right" valign="bottom" style="font-family:${FONT_BODY};font-size:13px;line-height:1.4;color:#8e9bb8;">
                    &copy; 2026 Dreamport
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top:12px;font-family:${FONT_BODY};font-size:12px;line-height:1.4;color:#667596;">
                    Sent from <a href="https://dreamport.ianjmacintosh.com" style="color:${COLOR_SKY};text-decoration:underline;">dreamport.ianjmacintosh.com</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>`,
  });
}

/**
 * VARIANT B — Editorial Crimson
 * Stark white Swiss-poster layout straight from the homepage's Dream Sequence
 * rows: zero cards, zero rounded corners, thick 2px solid Ink (#2a0610)
 * horizontal rules, and the 6-digit OTP set as a giant Crimson (#c8102e)
 * display numeral — unmissable and instantly double-clickable.
 */
function renderVariantB({ otp, type }: OtpEmailSample): string {
  const safeOtp = escapeHtml(otp);
  const subject = prototypeSubjectFor(type);

  return wrapEmailDocument({
    title: subject,
    preheader: `Your Dreamport code is ${otp}. It expires in 60 minutes.`,
    bodyBg: COLOR_WHITE,
    colorScheme: "light",
    bodyHtml: `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_WHITE}" style="background-color:${COLOR_WHITE};">
    <tr>
      <td align="center" style="padding:36px 16px 40px 16px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="dp-container" style="max-width:560px;margin:0 auto;">

          <!-- Masthead row -->
          <tr>
            <td style="padding:0 0 18px 0;border-bottom:2px solid ${COLOR_INK};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" valign="bottom" style="font-family:${FONT_HEADING};font-size:28px;font-weight:700;line-height:1;letter-spacing:-0.03em;color:${COLOR_INK};">
                    Dreamport
                  </td>
                  <td align="right" valign="bottom" style="font-family:${FONT_BODY};font-size:13px;font-weight:700;line-height:1.2;color:${COLOR_BLUSH_MUTED};">
                    ${escapeHtml(actionLabelFor(type))}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Giant Crimson display code band (Dream Sequence numeral motif) -->
          <tr>
            <td style="padding:34px 0 32px 0;border-bottom:2px solid ${COLOR_INK};">
              <p style="margin:0 0 10px 0;font-family:${FONT_BODY};font-size:15px;font-weight:700;line-height:1.4;color:${COLOR_INK};">
                ${escapeHtml(introFor(type))}
              </p>
              <div class="dp-code-poster" style="margin:14px 0 6px 0;font-family:${FONT_HEADING};font-size:72px;font-weight:700;line-height:0.95;letter-spacing:0.06em;color:${COLOR_CRIMSON};">
                ${safeOtp}
              </div>
              <p style="margin:12px 0 0 0;font-family:${FONT_BODY};font-size:13px;line-height:1.4;color:${COLOR_BLUSH_MUTED};">
                Double-click or tap and hold the code above to copy it.
              </p>
            </td>
          </tr>

          <!-- Two-column Ink-ruled facts row -->
          <tr>
            <td style="padding:20px 0 24px 0;border-bottom:2px solid ${COLOR_INK};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="dp-stack" width="44%" valign="top" style="padding-right:16px;">
                    <div style="font-family:${FONT_HEADING};font-size:14px;font-weight:700;line-height:1.3;color:${COLOR_INK};margin-bottom:4px;">
                      Expires in 60 minutes
                    </div>
                    <div style="font-family:${FONT_BODY};font-size:14px;line-height:1.5;color:${COLOR_BLUSH_MUTED};">
                      Each code works once. Need another? Request a fresh one on the sign-in screen.
                    </div>
                  </td>
                  <td class="dp-stack dp-stack-gap" width="56%" valign="top" style="padding-left:16px;">
                    <div style="font-family:${FONT_HEADING};font-size:14px;font-weight:700;line-height:1.3;color:${COLOR_INK};margin-bottom:4px;">
                      Didn&rsquo;t ask for this?
                    </div>
                    <div style="font-family:${FONT_BODY};font-size:14px;line-height:1.5;color:${COLOR_BLUSH_MUTED};">
                      You can ignore this email. No one can sign in without this code.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Compact Midnight footer band -->
          <tr>
            <td style="padding-top:24px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_MIDNIGHT}" style="background-color:${COLOR_MIDNIGHT};">
                <tr>
                  <td class="dp-pad" style="padding:20px 24px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td class="dp-stack" align="left" valign="middle" style="font-family:${FONT_HEADING};font-size:18px;font-weight:700;line-height:1.15;letter-spacing:-0.02em;color:${COLOR_WHITE};">
                          Keep dreaming, keep building.
                        </td>
                        <td class="dp-stack dp-stack-gap" align="right" valign="middle" style="font-family:${FONT_BODY};font-size:13px;font-weight:700;line-height:1.2;">
                          <a href="https://dreamport.ianjmacintosh.com" style="color:${COLOR_SKY};text-decoration:underline;">Open Dreamport</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding-top:12px;font-family:${FONT_BODY};font-size:12px;line-height:1.4;color:${COLOR_MUTED};">
              &copy; 2026 Dreamport
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>`,
  });
}

/**
 * VARIANT C — Window Mockup
 * Translates the homepage's signature Loaf mockup cards (`.mockup`) into pure
 * goofy email HTML: Ink (#2a0610) window chrome bar with three dots, crisp 2px
 * Ink frame, Blush (#fff0f2) worksheet value well with a 2px Ink bottom rule,
 * and a REAL nested-table 8px solid Ink hard offset drop shadow that works
 * even in Outlook without CSS box-shadow.
 */
function renderVariantC({ otp, to, type }: OtpEmailSample): string {
  const safeOtp = escapeHtml(otp);
  const safeTo = escapeHtml(to);
  const subject = prototypeSubjectFor(type);

  return wrapEmailDocument({
    title: subject,
    preheader: `Your Dreamport code is ${otp}. It expires in 60 minutes.`,
    bodyBg: COLOR_SURFACE,
    colorScheme: "light",
    bodyHtml: `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_SURFACE}" style="background-color:${COLOR_SURFACE};">
    <tr>
      <td align="center" style="padding:36px 16px 44px 16px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="540"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="dp-container" style="max-width:540px;margin:0 auto;">

          <!-- Wordmark above the window -->
          <tr>
            <td align="left" style="padding:0 0 18px 2px;font-family:${FONT_HEADING};font-size:26px;font-weight:700;line-height:1;letter-spacing:-0.03em;color:${COLOR_INK};">
              Dreamport
            </td>
          </tr>

          <!-- Goofy nested-table hard offset shadow wrapper (works in Gmail + Outlook!) -->
          <tr>
            <td>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr style="height:8px;">
                  <!-- Main Window Card spans the 8px top spacer row and the stretching right shadow row -->
                  <td rowspan="2" bgcolor="${COLOR_WHITE}" style="background-color:${COLOR_WHITE};border:2px solid ${COLOR_INK};">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">

                      <!-- Window Chrome Bar -->
                      <tr>
                        <td bgcolor="${COLOR_INK}" style="background-color:${COLOR_INK};padding:10px 16px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                            <tr>
                              <td align="left" valign="middle" style="font-family:${FONT_MONO};font-size:14px;line-height:1;letter-spacing:3px;color:#82626c;">
                                &#9679;&#9679;&#9679;
                              </td>
                              <td align="right" valign="middle" style="font-family:${FONT_MONO};font-size:11px;line-height:1;color:#c9aeb7;">
                                dreamport / sign-in
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Window Body -->
                      <tr>
                        <td class="dp-pad" style="padding:28px 30px 30px 30px;">
                          <div style="font-family:${FONT_BODY};font-size:12px;font-weight:800;line-height:1.2;color:${COLOR_BLUSH_MUTED};margin-bottom:8px;">
                            ${escapeHtml(actionLabelFor(type))} &rsaquo; ${safeTo}
                          </div>
                          <h1 style="margin:0 0 12px 0;font-family:${FONT_HEADING};font-size:28px;font-weight:700;line-height:1.1;letter-spacing:-0.03em;color:${COLOR_INK};">
                            ${escapeHtml(headingFor(type))}
                          </h1>
                          <p style="margin:0 0 22px 0;font-family:${FONT_BODY};font-size:16px;line-height:1.5;color:${COLOR_INK};">
                            ${escapeHtml(introFor(type))}
                          </p>

                          <!-- Loaf-mockup Worksheet Field Well -->
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                            <tr>
                              <td style="padding-bottom:6px;font-family:${FONT_HEADING};font-size:14px;font-weight:700;line-height:1.2;color:${COLOR_INK};">
                                One-time code
                              </td>
                            </tr>
                            <tr>
                              <td bgcolor="${COLOR_BLUSH}" style="background-color:${COLOR_BLUSH};border-bottom:2px solid ${COLOR_INK};padding:18px 18px 16px 18px;">
                                <div class="dp-code-big" style="font-family:${FONT_MONO};font-size:40px;font-weight:700;line-height:1;letter-spacing:9px;color:${COLOR_INK};">
                                  ${safeOtp}
                                </div>
                              </td>
                            </tr>
                          </table>

                          <!-- Checklist-style notes echoing Loaf's task rows -->
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:22px;">
                            <tr>
                              <td width="22" valign="top" style="padding-top:2px;font-family:${FONT_HEADING};font-size:14px;font-weight:700;color:${COLOR_CRIMSON};">
                                1.
                              </td>
                              <td style="padding-bottom:8px;font-family:${FONT_BODY};font-size:14px;line-height:1.45;color:${COLOR_INK};">
                                This code expires in <strong>60 minutes</strong> and works once.
                              </td>
                            </tr>
                            <tr>
                              <td width="22" valign="top" style="padding-top:2px;font-family:${FONT_HEADING};font-size:14px;font-weight:700;color:${COLOR_CRIMSON};">
                                2.
                              </td>
                              <td style="font-family:${FONT_BODY};font-size:14px;line-height:1.45;color:${COLOR_BLUSH_MUTED};">
                                Didn&rsquo;t request this code? Ignore this email and nothing will happen.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>

                  <!-- Top-right 8px offset notch -->
                  <td width="8" height="8" style="width:8px;height:8px;font-size:0;line-height:0;">&nbsp;</td>
                </tr>

                <!-- Right hard shadow column stretches flush to the bottom of the card -->
                <tr>
                  <td width="8" bgcolor="${COLOR_INK}" style="width:8px;height:100%;background-color:${COLOR_INK};font-size:0;line-height:0;">&nbsp;</td>
                </tr>

                <!-- Bottom hard shadow row (8px tall, offset right 8px) -->
                <tr>
                  <td colspan="2" style="font-size:0;line-height:0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td width="8" height="8" style="width:8px;height:8px;font-size:0;line-height:0;">&nbsp;</td>
                        <td bgcolor="${COLOR_INK}" height="8" style="background-color:${COLOR_INK};height:8px;font-size:0;line-height:0;">&nbsp;</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Quiet footer under the shadow -->
          <tr>
            <td style="padding:22px 2px 0 2px;font-family:${FONT_BODY};font-size:13px;line-height:1.5;color:${COLOR_MUTED};">
              <strong style="color:${COLOR_MIDNIGHT};">Keep dreaming, keep building.</strong> &nbsp;&middot;&nbsp; &copy; 2026 Dreamport
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>`,
  });
}

/**
 * VARIANT D — Split App Sheet
 * Bridges the signed-in White app palette (#301) and the landing footer (#300):
 * Midnight AppNav top band, clean white body with a 4px Sky left accent rail
 * on a #f1f3f7 cool-surface code callout (echoing Dreamport's Notice pattern),
 * and a Midnight bottom band with a giant tracked DREAMPORT wordmark.
 */
function renderVariantD({ otp, type }: OtpEmailSample): string {
  const safeOtp = escapeHtml(otp);
  const subject = prototypeSubjectFor(type);

  return wrapEmailDocument({
    title: subject,
    preheader: `Your Dreamport code is ${otp}. It expires in 60 minutes.`,
    bodyBg: COLOR_SURFACE,
    colorScheme: "light",
    bodyHtml: `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_SURFACE}" style="background-color:${COLOR_SURFACE};">
    <tr>
      <td align="center" style="padding:32px 16px 40px 16px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="dp-container" style="max-width:560px;margin:0 auto;border:1px solid ${COLOR_BORDER};">

          <!-- Midnight AppNav-style Header Band -->
          <tr>
            <td bgcolor="${COLOR_MIDNIGHT}" class="dp-pad" style="background-color:${COLOR_MIDNIGHT};padding:22px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" valign="middle" style="font-family:${FONT_HEADING};font-size:24px;font-weight:700;line-height:1;letter-spacing:-0.03em;color:${COLOR_WHITE};">
                    Dreamport
                  </td>
                  <td align="right" valign="middle" style="font-family:${FONT_BODY};font-size:12px;font-weight:700;line-height:1;color:${COLOR_SKY};">
                    ${escapeHtml(actionLabelFor(type))}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Clean White App Body -->
          <tr>
            <td bgcolor="${COLOR_WHITE}" class="dp-pad" style="background-color:${COLOR_WHITE};padding:34px 32px 32px 32px;">
              <h1 style="margin:0 0 10px 0;font-family:${FONT_HEADING};font-size:28px;font-weight:700;line-height:1.15;letter-spacing:-0.025em;color:${COLOR_MIDNIGHT};">
                ${escapeHtml(headingFor(type))}
              </h1>
              <p style="margin:0 0 24px 0;font-family:${FONT_BODY};font-size:16px;line-height:1.55;color:${COLOR_MIDNIGHT};">
                ${escapeHtml(introFor(type))}
              </p>

              <!-- Sky-railed cool-surface code strip -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_SURFACE}" style="background-color:${COLOR_SURFACE};border-left:4px solid ${COLOR_MIDNIGHT};">
                <tr>
                  <td style="padding:22px 24px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        <td align="left" valign="middle">
                          <div style="font-family:${FONT_BODY};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${COLOR_MUTED};margin-bottom:6px;">
                            One-time code
                          </div>
                          <div class="dp-code-big" style="font-family:${FONT_MONO};font-size:40px;font-weight:700;line-height:1;letter-spacing:8px;color:${COLOR_MIDNIGHT};">
                            ${safeOtp}
                          </div>
                        </td>
                        <td align="right" valign="top" style="padding-left:12px;">
                          <span style="display:inline-block;padding:4px 9px;background-color:${COLOR_MIDNIGHT};font-family:${FONT_BODY};font-size:11px;font-weight:700;color:${COLOR_SKY};white-space:nowrap;">
                            60 min
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0 0;font-family:${FONT_BODY};font-size:14px;line-height:1.6;color:${COLOR_MUTED};">
                This code can only be used once. If you didn&rsquo;t ask to sign in to Dreamport, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Midnight Footer Band with cropped giant DREAMPORT wordmark echo -->
          <tr>
            <td bgcolor="${COLOR_MIDNIGHT}" style="background-color:${COLOR_MIDNIGHT};padding:22px 32px 0 32px;overflow:hidden;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" style="padding-bottom:14px;">
                    <span style="font-family:${FONT_HEADING};font-size:16px;font-weight:700;color:${COLOR_WHITE};">Keep dreaming, keep building.</span>
                    <span style="font-family:${FONT_BODY};font-size:13px;color:#8e9bb8;"> &nbsp;&middot;&nbsp; </span>
                    <a href="https://dreamport.ianjmacintosh.com" style="font-family:${FONT_BODY};font-size:13px;font-weight:700;color:${COLOR_SKY};text-decoration:underline;">dreamport.ianjmacintosh.com</a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-family:${FONT_HEADING};font-size:56px;font-weight:700;line-height:0.74;letter-spacing:0.04em;color:#17223d;padding-top:4px;" aria-hidden="true">
                    DREAMPORT
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>`,
  });
}

/**
 * VARIANT E — Signature Letter
 * Plain-text soul, homepage bones: pure white canvas with zero outer grey card
 * chrome, left-aligned 480px reading column, anchored by a 3px Crimson & Sky
 * three-swatch hairline bar at the top. Ultra-fast, zero layout fragility,
 * virtually immune to dark-mode inversion glitches.
 */
function renderVariantE({ otp, type }: OtpEmailSample): string {
  const safeOtp = escapeHtml(otp);
  const subject = prototypeSubjectFor(type);

  return wrapEmailDocument({
    title: subject,
    preheader: `Your Dreamport code is ${otp}. It expires in 60 minutes.`,
    bodyBg: COLOR_WHITE,
    colorScheme: "light dark",
    bodyHtml: `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COLOR_WHITE}" style="background-color:${COLOR_WHITE};">
    <tr>
      <td align="center" style="padding:36px 20px 44px 20px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="480"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="dp-container" style="max-width:480px;margin:0 auto;">

          <!-- 3-swatch Crimson & Sky signature hairline (pure table cells) -->
          <tr>
            <td style="padding-bottom:24px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td width="76%" height="4" bgcolor="${COLOR_MIDNIGHT}" style="background-color:${COLOR_MIDNIGHT};height:4px;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="14%" height="4" bgcolor="${COLOR_CRIMSON}" style="background-color:${COLOR_CRIMSON};height:4px;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="10%" height="4" bgcolor="${COLOR_SKY}" style="background-color:${COLOR_SKY};height:4px;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Wordmark -->
          <tr>
            <td style="padding-bottom:20px;font-family:${FONT_HEADING};font-size:22px;font-weight:700;line-height:1;letter-spacing:-0.03em;color:${COLOR_MIDNIGHT};">
              Dreamport
            </td>
          </tr>

          <!-- Conversational opener -->
          <tr>
            <td style="padding-bottom:18px;font-family:${FONT_BODY};font-size:16px;line-height:1.6;color:${COLOR_MIDNIGHT};">
              ${escapeHtml(introFor(type))}
            </td>
          </tr>

          <!-- Clean inline code block -->
          <tr>
            <td style="padding-bottom:20px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR_SURFACE}" style="background-color:${COLOR_SURFACE};border:1px solid ${COLOR_BORDER};">
                <tr>
                  <td style="padding:16px 24px;">
                    <span class="dp-code-big" style="font-family:${FONT_MONO};font-size:34px;font-weight:700;line-height:1;letter-spacing:8px;color:${COLOR_MIDNIGHT};">
                      ${safeOtp}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Plain details -->
          <tr>
            <td style="padding-bottom:28px;font-family:${FONT_BODY};font-size:15px;line-height:1.6;color:${COLOR_MUTED};">
              This code expires in 60 minutes. If you didn&rsquo;t request it, you can ignore this email.
            </td>
          </tr>

          <!-- Hairline sign-off -->
          <tr>
            <td style="padding-top:18px;border-top:1px solid ${COLOR_BORDER};font-family:${FONT_BODY};font-size:13px;line-height:1.6;color:${COLOR_MUTED};">
              <strong style="font-family:${FONT_HEADING};color:${COLOR_MIDNIGHT};">Keep dreaming, keep building.</strong><br />
              <a href="https://dreamport.ianjmacintosh.com" style="color:${COLOR_MIDNIGHT};text-decoration:underline;">dreamport.ianjmacintosh.com</a> &nbsp;&middot;&nbsp; &copy; 2026 Dreamport
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>`,
  });
}

export const OTP_EMAIL_VARIANTS: readonly OtpEmailVariant[] = [
  {
    key: "A",
    name: "Midnight Star Chart",
    tagline:
      "Full-dark night sky from the hero and footer, with a Sky-striped code panel.",
    homepageCue: "HeroVideo scrim + StarChartFooter + signed-in Focus Band",
    emailQuirks:
      "Table-built Unicode stars (safe with images blocked); dark background resists dark-mode color-flip surprises.",
    renderHtml: renderVariantA,
  },
  {
    key: "B",
    name: "Editorial Crimson",
    tagline:
      "Zero-card Swiss poster on stark white: 2px Ink rules and a giant Crimson code.",
    homepageCue: "DreamSequenceRow big crimson numerals + 2px Ink hairlines",
    emailQuirks:
      "No boxes or shadows to break in Outlook; giant single text node makes double-click copying effortless.",
    renderHtml: renderVariantB,
  },
  {
    key: "C",
    name: "Window Mockup",
    tagline:
      "Loaf-style Ink browser window with a Blush value well and a table-built hard shadow.",
    homepageCue: "DreamSequenceRow tilted Loaf mockup cards",
    emailQuirks:
      "Goofy nested-table 8px solid Ink offset shadow renders crisply even in Outlook where box-shadow is stripped.",
    renderHtml: renderVariantC,
  },
  {
    key: "D",
    name: "Split App Sheet",
    tagline:
      "Midnight AppNav header, White app body with a left-railed code strip, cropped DREAMPORT footer.",
    homepageCue: "White app palette (#301) + StarChartFooter giant wordmark",
    emailQuirks:
      "Classic 560px transactional container; crisp light readability with heavy Midnight brand anchors top and bottom.",
    renderHtml: renderVariantD,
  },
  {
    key: "E",
    name: "Signature Letter",
    tagline:
      "Bare-bones left-aligned note on pure white, capped with a 3-swatch Crimson & Sky hairline.",
    homepageCue:
      "Full Crimson & Sky palette distilled to one 4px signature rule",
    emailQuirks:
      "No outer card chrome at all — blends naturally into Gmail, Fastmail, and Apple Mail reading panes.",
    renderHtml: renderVariantE,
  },
] as const;

export function getOtpEmailVariant(key: string | undefined): OtpEmailVariant {
  return (
    OTP_EMAIL_VARIANTS.find((v) => v.key === key?.toUpperCase()) ??
    OTP_EMAIL_VARIANTS[0]
  );
}
