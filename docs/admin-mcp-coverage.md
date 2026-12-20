# Admin MCP coverage

Audited against admin.html at a9449b2346fa1fff8cdd369734a55e82037b9520. The first 117 behaviors came from the baseline. The follow-up adds 14 explicit controls and supporting operations. A behavior is one user-visible capability, including grouped output fields. Tool counts and UI behavior counts measure different things.

Every row maps to a registered tool and a test group in web/test/admin-mcp.test.js. The last column gives the test name prefix. The panel parity test checks UI symbol, tab, tool visibility, test reference and scope for each row. Related controls share tests. This is traceability, not 131 independent browser assertions.

Paths are relative to /api/admin unless noted. All write sessions also need admin:read. Write previews require browser confirmation to apply. Upload stores temporary bytes only. Operation reads the result of an approved write.

Navigation, expansion, selection and clipboard actions use returned IDs and data. Clearing selection discards the local key list. Cancel an edit before submitting by discarding the draft. To refresh, repeat the corresponding read. Visual layout and focus have no remote side effects.

|ID|Tab|UI symbol|Behavior|Operation|Tool|Scope|Automated test prefix|
|---|---|---|---|---|---|---|---|
|C001|Overview|renderOverview|accounts and anonymous|stats + library|overview|admin:read|panel calculations:|
|C002|Overview|renderOverview|moved browsers and saves|stats + library|overview|admin:read|panel calculations:|
|C003|Overview|renderOverview|active 1/7/30|stats + library|overview|admin:read|panel calculations:|
|C004|Overview|renderOverview|hours and average|stats + library|overview|admin:read|panel calculations:|
|C005|Overview|renderOverview|levels and members|stats + library|overview|admin:read|panel calculations:|
|C006|Overview|renderOverview|saves and older copies|stats + library|overview|admin:read|panel calculations:|
|C007|Overview|renderOverview|data sets and sizes|stats + library|overview|admin:read|panel calculations:|
|C008|Overview|renderOverview|report states|stats + library|overview|admin:read|panel calculations:|
|C009|Overview|renderOverview|consent|stats + library|overview|admin:read|panel calculations:|
|C010|Overview|renderOverview|languages|stats + library|overview|admin:read|panel calculations:|
|C011|Overview|renderOverview|attention drilldowns|stats + library|overview|admin:read|overview and insights|
|C012|Overview|renderOverview|daily active mean|stats + library|overview|admin:read|overview and insights|
|C013|Overview|renderOverview|hours chart|stats + library|overview|admin:read|overview and insights|
|C014|Overview|renderOverview|new people chart|stats + library|overview|admin:read|overview and insights|
|C015|Overview|renderOverview|reports chart|stats + library|overview|admin:read|overview and insights|
|C016|Overview|renderOverview|7/30/90 comparisons|stats + library|overview|admin:read|overview and insights|
|C017|Insights|renderInsights|period|stats|insights|admin:read|overview and insights|
|C018|Insights|renderInsights|usage|stats|insights|admin:read|overview and insights|
|C019|Insights|renderInsights|engagement|stats|insights|admin:read|overview and insights|
|C020|Insights|renderInsights|funnel|stats|insights|admin:read|overview and insights|
|C021|Insights|renderInsights|drop-offs|stats|insights|admin:read|overview and insights|
|C022|Insights|renderInsights|retention|stats|insights|admin:read|overview and insights|
|C023|Insights|renderInsights|cohorts|stats|insights|admin:read|overview and insights|
|C024|Insights|renderInsights|sources|stats|insights|admin:read|overview and insights|
|C025|Insights|renderInsights|campaigns|stats|insights|admin:read|overview and insights|
|C026|Insights|renderInsights|devices|stats|insights|admin:read|overview and insights|
|C027|Insights|renderInsights|OS|stats|insights|admin:read|overview and insights|
|C028|Insights|renderInsights|browsers|stats|insights|admin:read|overview and insights|
|C029|People|renderPeople|search|stats|people|admin:read|people, members|
|C030|People|renderPeople|kind filter|stats|people|admin:read|people, members|
|C031|People|renderPeople|sort|stats|people|admin:read|people, members|
|C032|People|renderPeople|direction|stats|people|admin:read|people, members|
|C033|People|renderPeople|pagination|stats|people|admin:read|people, members|
|C034|People|renderPeople|detail|stats|people|admin:read|people, members|
|C035|People|renderPeople|activity|stats|people|admin:read|people, members|
|C036|People|renderPeople|linked IDs|stats|people|admin:read|people, members|
|C037|People|renderPeople|plan sources|stats|people|admin:read|people, members|
|C038|People|renderPeople|cloud usage|stats|people|admin:read|people, members|
|C039|People|renderPeople|errors|stats|people|admin:read|people, members|
|C040|People|give|grant|cloud|gift|admin:write + confirmation|gift: write scope|
|C041|People|give|revoke|cloud|gift|admin:write + confirmation|gift: write scope|
|C042|People|showBackups|list|backups|backups|admin:read|people, members|
|C043|People|restoreBackup|restore selected without overwrite|backups|restore|admin:write + confirmation|a concurrent cloud file|
|C044|Members|renderMembers|integration|members|members|admin:read|people, members|
|C045|Members|renderMembers|webhook|members|members|admin:read|people, members|
|C046|Members|renderMembers|level|members|members|admin:read|people, members|
|C047|Members|renderMembers|expiry|members|members|admin:read|people, members|
|C048|Members|renderMembers|links|members|members|admin:read|people, members|
|C049|Members|renderMembers|search|members|members|admin:read|people, members|
|C050|Members|linkMember|link|member-link|link_member|admin:write + confirmation|link_member, restore|
|C051|Members|linkMember|unlink|member-link|link_member|admin:write + confirmation|link_member, restore|
|C052|Errors|renderErrors|state|stats + errors|investigate|admin:read|panel calculations:|
|C053|Errors|renderErrors|sent|stats + errors|investigate|admin:read|panel calculations:|
|C054|Errors|renderErrors|person|stats + errors|investigate|admin:read|panel calculations:|
|C055|Errors|renderErrors|linked browsers|stats + errors|investigate|admin:read|panel calculations:|
|C056|Errors|renderErrors|search|stats + errors|investigate|admin:read|panel calculations:|
|C057|Errors|renderErrors|groups|stats + errors|investigate|admin:read|panel calculations:|
|C058|Errors|renderErrors|time range|stats + errors|investigate|admin:read|panel calculations:|
|C059|Errors|renderErrors|browser|stats + errors|investigate|admin:read|panel calculations:|
|C060|Errors|renderErrors|engine|stats + errors|investigate|admin:read|panel calculations:|
|C061|Errors|renderErrors|channel|stats + errors|investigate|admin:read|panel calculations:|
|C062|Errors|renderErrors|version|stats + errors|investigate|admin:read|panel calculations:|
|C063|Errors|renderErrors|affected players|stats + errors|investigate|admin:read|panel calculations:|
|C064|Errors|renderErrors|Chrome crashes|stats + errors|investigate|admin:read|panel calculations:|
|C065|Errors|renderErrors|multiplayer evidence|stats + errors|investigate|admin:read|investigate, report|
|C066|Errors|openReport|full report|report|report|admin:read|panel calculations:|
|C067|Errors|openReport|logs|report|report|admin:read|panel calculations:|
|C068|Errors|openReport|copy and export|report|report|admin:read|panel calculations:|
|C069|Errors|openReport|answer delivery|report|report|admin:read|panel calculations:|
|C070|Errors|openReport|seen|report|report|admin:read|panel calculations:|
|C071|Errors|openReport|submitted file|report-save|attachment|admin:read|investigate, report|
|C072|Errors|openReport|automatic save|report-save|attachment|admin:read|opening and bulk|
|C073|Errors|renderErrors|running games|online-running|online|admin:read|SDK call and staging|
|C074|Errors|saveStates|single|errors|set_states|admin:write + confirmation|link_member, restore|
|C075|Errors|saveStates|selected|errors|set_states|admin:write + confirmation|link_member, restore|
|C076|Errors|saveStates|shown|errors|set_states|admin:write + confirmation|link_member, restore|
|C077|Errors|saveStates|all six states|errors|set_states|admin:write + confirmation|link_member, restore|
|C078|Errors|saveAnswer|create|report-answer|answer|admin:write + confirmation|link_member, restore|
|C079|Errors|saveAnswer|edit|report-answer|answer|admin:write + confirmation|link_member, restore|
|C080|Errors|saveAnswer|remove|report-answer|answer|admin:write + confirmation|link_member, restore|
|C081|Library|renderLibrary|metadata|library|databases|admin:read|databases, backgrounds|
|C082|Library|renderLibrary|card state|library|databases|admin:read|databases, backgrounds|
|C083|Library|renderLibrary|availability|library|databases|admin:read|databases, backgrounds|
|C084|Library|renderLibrary|stage ZIP|library|database|admin:write + confirmation|upload, database|
|C085|Library|renderLibrary|validate|library|database|admin:write + confirmation|upload, database|
|C086|Library|renderLibrary|finalize|library|database|admin:write + confirmation|upload, database|
|C087|Library|renderLibrary|edit|library|database|admin:write + confirmation|upload, database|
|C088|Library|renderLibrary|remove|library|database|admin:write + confirmation|upload, database|
|C089|Library|renderLibrary|missing cards|library|database|admin:write + confirmation|upload, database|
|C090|Library|renderLibrary|progress|library|database|admin:write + confirmation|upload, database|
|C091|Backgrounds|renderBackgrounds|sets|backgrounds|backgrounds|admin:read|databases, backgrounds|
|C092|Backgrounds|renderBackgrounds|pictures|backgrounds|backgrounds|admin:read|databases, backgrounds|
|C093|Backgrounds|renderBackgrounds|create|backgrounds|background|admin:write + confirmation|upload, database|
|C094|Backgrounds|renderBackgrounds|rename|backgrounds|background|admin:write + confirmation|upload, database|
|C095|Backgrounds|renderBackgrounds|publish|backgrounds|background|admin:write + confirmation|upload, database|
|C096|Backgrounds|renderBackgrounds|unpublish|backgrounds|background|admin:write + confirmation|upload, database|
|C097|Backgrounds|renderBackgrounds|upload multiple|backgrounds|background|admin:write + confirmation|upload, database|
|C098|Backgrounds|renderBackgrounds|thumbnails|backgrounds|background|admin:write + confirmation|upload, database|
|C099|Backgrounds|renderBackgrounds|remove picture|backgrounds|background|admin:write + confirmation|upload, database|
|C100|Backgrounds|renderBackgrounds|delete set|backgrounds|background|admin:write + confirmation|upload, database|
|C101|Early|loadEarly|features|early|early|admin:read|databases, backgrounds|
|C102|Early|loadEarly|databases|early|early|admin:read|databases, backgrounds|
|C103|Early|loadEarly|dates|early|early|admin:read|databases, backgrounds|
|C104|Early|loadEarly|permanent restrictions|early|early|admin:read|databases, backgrounds|
|C105|Early|loadEarly|change date|early|opening|admin:write + confirmation|upload, database|
|C106|Early|loadEarly|open now|early|opening|admin:write + confirmation|upload, database|
|C107|Draw|loadDraw|status|draw|draw|admin:read|databases, backgrounds|
|C108|Draw|loadDraw|eligibility|draw|draw|admin:read|databases, backgrounds|
|C109|Draw|loadDraw|participants|draw|draw|admin:read|databases, backgrounds|
|C110|Draw|loadDraw|history|draw|draw|admin:read|databases, backgrounds|
|C111|Draw|loadDraw|usage|draw|draw|admin:read|databases, backgrounds|
|C112|Draw|loadDraw|registrations|draw|draw|admin:read|databases, backgrounds|
|C113|Draw|loadDraw|pause|draw|draw_action|admin:write + confirmation|draw_action:|
|C114|Draw|loadDraw|resume|draw|draw_action|admin:write + confirmation|draw_action:|
|C115|Draw|loadDraw|skip|draw|draw_action|admin:write + confirmation|draw_action:|
|C116|Draw|loadDraw|unskip|draw|draw_action|admin:write + confirmation|draw_action:|
|C117|Draw|loadDraw|draw pending|draw|draw_action|admin:write + confirmation|draw_action:|
|C118|Overview|renderAll|refresh active data|stats|overview|admin:read|overview and insights|
|C119|People|renderPeople|show linked browsers|stats|people|admin:read|people, members|
|C120|People|detailHtml|copy account ID or email|stats|people|admin:read|people, members|
|C121|Errors|renderErrors|state and sent counts|errors|investigate|admin:read|panel calculations:|
|C122|Errors|renderErrors|answer availability and seen|errors|report|admin:read|panel calculations:|
|C123|Errors|renderErrors|clear filters and page through results|errors|investigate|admin:read|panel calculations:|
|C124|Errors|renderPicked|retrieve confirmed batch outcome|MCP outcome|operation|admin:write|gift: write scope|
|C125|Library|renderLibrary|title card image|indexed image lookup|panel_image|admin:read|panel thumbnails|
|C126|Library|renderLibrary|default UTC opening|library|databases|admin:read|panel thumbnails|
|C127|Library|renderLibrary|one-use validated ZIP transfer|PUT /mcp/admin/upload/{id}|upload|admin:write|upload, database|
|C128|Backgrounds|renderBackgrounds|one-use validated picture transfer|PUT /mcp/admin/upload/{id}|upload|admin:write|upload, database|
|C129|Backgrounds|renderBackgrounds|view thumbnails|indexed image lookup|panel_image|admin:read|panel thumbnails|
|C130|Draw|loadDraw|rules link|draw-rules|draw|admin:read|opening and bulk|
|C131|Draw|loadDraw|paying winner count|draw|draw|admin:read|databases, backgrounds|

## Audit result

|Tab|Mapped behaviors|Registered tools used|
|---|---:|---|
|Overview|17|overview|
|Insights|12|insights|
|People|17|people, gift, backups, restore|
|Members|8|members, link_member|
|Errors|33|investigate, report, attachment, online, set_states, answer, operation|
|Library|13|databases, database, upload, panel_image|
|Backgrounds|12|backgrounds, background, upload, panel_image|
|Early|6|early, opening|
|Draw|13|draw, draw_action|

All 131 rows reference available tools. The registry has 25 names, including 14 with read-only access. No additional unmapped action was identified in this pass. The approval status lookup and temporary file handles are shared facilities.

## Boundaries

- Report searches use the retained index. Search strings also check logs on the requested page. Follow every offset and inspect unavailable keys before drawing conclusions. Older live entries can lack a game version. A missing game is unknown. Chrome counts cover the site, not a filtered time series. A report correlation does not establish who caused a crash or whether a multiplayer join succeeded.
- The panel's release history limits 90-day comparisons. A missing prior period remains null. Membership and draw eligibility may be unknown during account-service outages.
- Processing updates are stage or picture counts. The client measures upload bytes. A browser-ready receipt is not proof of publication. Reread the target after approval. Conditional storage claims prevent replay of one approval. Separate operations remain subject to the underlying services' concurrency behavior. A partial batch cannot be rolled back atomically.
- This audit covers the admin panel. The preview-only date switch in game Help, support credentials, game engine and relay administration are outside it.
