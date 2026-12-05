<#-- Override (spec 166): the stock template renders the link as plain text inside the message, which the
     sanitiser cannot style, so the one button is built here. Wording is in messages_en.properties.
     Stock args: {0} link, {1} expiry, {2} realm, {3} actions, {4} formatted expiry. -->
<#import "template.ftl" as layout>
<#outputformat "plainText">
<#assign requiredActionsText><#if requiredActions??><@layout.actionList requiredActions/></#if></#assign>
</#outputformat>
<@layout.emailLayout>
<@layout.lead>${kcSanitize(msg("executeActionsBodyHtml", link, linkExpiration, realmName, requiredActionsText, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.lead>
<@layout.button link=link label=msg("executeActionsButton")/>
<@layout.note>${kcSanitize(msg("executeActionsNoteHtml", link, linkExpiration, realmName, requiredActionsText, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.note>
</@layout.emailLayout>
