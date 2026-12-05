<#-- Override (spec 166): builds the one button; the stock template leaves the link unstyled. -->
<#import "template.ftl" as layout>
<@layout.emailLayout>
<@layout.lead>${kcSanitize(msg("identityProviderLinkBodyHtml", identityProviderDisplayName, realmName, identityProviderContext.username, link, linkExpiration, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.lead>
<@layout.button link=link label=msg("identityProviderLinkButton")/>
<@layout.note>${kcSanitize(msg("identityProviderLinkNoteHtml", identityProviderDisplayName, realmName, identityProviderContext.username, link, linkExpiration, linkExpirationFormatter(linkExpiration)))?no_esc}</@layout.note>
</@layout.emailLayout>
