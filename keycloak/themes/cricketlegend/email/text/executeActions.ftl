<#ftl output_format="plainText">
<#-- Override (spec 166): joins the required actions in plain words ("a and b"). -->
<#import "template.ftl" as layout>
<#assign requiredActionsText><#if requiredActions??><@layout.actionList requiredActions/></#if></#assign>
${msg("executeActionsBody", link, linkExpiration, realmName, requiredActionsText, linkExpirationFormatter(linkExpiration))}
