<#-- Override (spec 166): builds the one button; the stock template leaves the link unstyled. -->
<#import "template.ftl" as layout>
<@layout.emailLayout>
<@layout.lead>${kcSanitize(msg("emailVerificationBodyHtml", link, linkExpiration, realmName, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.lead>
<@layout.button link=link label=msg("emailVerificationButton")/>
<@layout.note>${kcSanitize(msg("emailVerificationNoteHtml", link, linkExpiration, realmName, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.note>
</@layout.emailLayout>
