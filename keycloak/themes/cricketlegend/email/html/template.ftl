<#--
  Cricket Legend email layout (spec 166). Same look as the application emails
  (backend/src/main/resources/templates/email/base-layout.html): green header with the product name,
  white 480 px card on #f4f6f5, one button, footer. Inline styles and table layout only (email
  clients), no web fonts, no remote images, no JavaScript. Colours are a deliberate copy of
  ui/src/theme.ts: primary #2f6e4f, text #14231c, secondary #52655c, divider #dee6e1.

  Macros: emailLayout (the frame), lead (opening text), button (the one call to action), note (the
  quieter expiry and "ignore this" lines). Untouched stock templates only use emailLayout.
-->
<#macro emailLayout>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cricket Legend</title>
</head>
<body style="margin:0; padding:24px 12px; background-color:#f4f6f5; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr>
<td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px; background-color:#ffffff; border:1px solid #dee6e1; border-radius:8px; overflow:hidden;">
<tr>
<td style="background-color:#2f6e4f; padding:20px 24px;">
<span style="color:#ffffff; font-size:18px; font-weight:600;">Cricket Legend</span>
</td>
</tr>
<tr>
<td style="padding:24px; color:#14231c; font-size:15px; line-height:1.5;">
<#nested>
</td>
</tr>
<tr>
<td style="padding:16px 24px; border-top:1px solid #dee6e1; color:#52655c; font-size:12px; line-height:1.5;">
Cricket Legend Platform &middot; Multi-club cricket management<br>
Need help? <a href="mailto:support@cricketlegend.co.za" style="color:#2f6e4f;">support@cricketlegend.co.za</a>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>
</#macro>

<#macro lead>
<div style="color:#14231c; font-size:15px; line-height:1.5;"><#nested></div>
</#macro>

<#macro button link label>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 16px 0;">
<tr>
<td style="background-color:#2f6e4f; border-radius:6px;">
<a href="${link}" style="display:inline-block; padding:12px 24px; color:#ffffff; font-size:15px; line-height:20px; font-weight:600; text-decoration:none;">${label}</a>
</td>
</tr>
</table>
</#macro>

<#macro note>
<div style="color:#52655c; font-size:13px; line-height:1.5;"><#nested></div>
</#macro>

<#-- "a", "a and b", "a, b and c" from the requiredAction.* messages -->
<#macro actionList actions><#list actions as action>${msg("requiredAction.${action}")}<#if action?has_next><#if action?index == actions?size - 2> and <#else>, </#if></#if></#list></#macro>
