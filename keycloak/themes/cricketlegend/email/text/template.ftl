<#ftl output_format="plainText">
<#--
  Plain-text helpers for the Cricket Legend email theme (spec 166). The stock text templates have no
  layout, so this file only holds the shared macro that joins required actions in plain words
  ("a", "a and b", "a, b and c"). Imported by text/executeActions.ftl.
-->
<#macro actionList actions><#list actions as action>${msg("requiredAction.${action}")}<#if action?has_next><#if action?index == actions?size - 2> and <#else>, </#if></#if></#list></#macro>
