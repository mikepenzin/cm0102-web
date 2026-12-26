# Admin MCP coverage

Audited against admin.html at a9449b2346fa1fff8cdd369734a55e82037b9520. The first 117 behaviors came from the baseline. The follow-up adds 14 explicit controls and supporting operations; the causes of error reports add two (C132, C133); the polls one (C134). A behavior is one user-visible capability, including grouped output fields. Tool counts and UI behavior counts measure different things.

Every row maps to a registered tool and a test group in web/test/admin-mcp.test.js. The test prefix column names that group. The panel parity test checks UI symbol, tab, tool visibility, test reference and scope for each row. Evidence names the test (by its name prefix) and the line of the assertion that checks the row's own result, in web/test/admin-mcp.test.js, not only that the tool was called. Status is Verified when such an assertion exists, Partial when only part of the result is asserted, Missing when none is, and Blocked when it cannot be checked locally. Related controls share tests. These are server-side tool assertions with seeded fixtures, not browser runs. Evidence line numbers are those of commit eb0101a; later commits moved them (C225 moved player text under `untrusted`), and the test names stay the reference.

Paths are relative to /api/admin unless noted. All write sessions also need admin:read. Write previews require browser confirmation to apply. Upload stores temporary bytes only. Operation reads the result of an approved write.

Navigation, expansion, selection and clipboard actions use returned IDs and data. Clearing selection discards the local key list. Cancel an edit before submitting by discarding the draft. To refresh, repeat the corresponding read. Visual layout and focus have no remote side effects.

|ID|Tab|UI symbol|Behavior|Operation|Tool|Scope|Automated test prefix|Evidence|Status|
|---|---|---|---|---|---|---|---|---|---|
|C001|Overview|renderOverview|accounts and anonymous|stats + library|overview|admin:read|panel calculations:|panel calculations: L690 (accounts, anonymous)|Verified|
|C002|Overview|renderOverview|moved browsers and saves|stats + library|overview|admin:read|panel calculations:|panel calculations: L690 (moved, movedSaves)|Verified|
|C003|Overview|renderOverview|active 1/7/30|stats + library|overview|admin:read|panel calculations:|panel calculations: L690 (activeToday, active7, active30)|Verified|
|C004|Overview|renderOverview|hours and average|stats + library|overview|admin:read|panel calculations:|panel calculations: L690, L691 (hours per person)|Verified|
|C005|Overview|renderOverview|levels and members|stats + library|overview|admin:read|panel calculations:|G11 row assertions: overview cards L1190, L1191; overview and insights: L176|Verified|
|C006|Overview|renderOverview|saves and older copies|stats + library|overview|admin:read|panel calculations:|panel calculations: L690 (saves, older, bytes)|Verified|
|C007|Overview|renderOverview|data sets and sizes|stats + library|overview|admin:read|panel calculations:|panel calculations: L690 (sets, setsBytes)|Verified|
|C008|Overview|renderOverview|report states|stats + library|overview|admin:read|panel calculations:|G11 row assertions: overview cards L1193|Verified|
|C009|Overview|renderOverview|consent|stats + library|overview|admin:read|panel calculations:|overview and insights: L177|Verified|
|C010|Overview|renderOverview|languages|stats + library|overview|admin:read|panel calculations:|panel calculations: L692|Verified|
|C011|Overview|renderOverview|attention drilldowns|stats + library|overview|admin:read|overview and insights|G11 row assertions: overview cards L1196-L1199; overview and insights: L178|Verified|
|C012|Overview|renderOverview|daily active mean|stats + library|overview|admin:read|overview and insights|G11 row assertions: overview cards L1201; panel calculations: L693|Verified|
|C013|Overview|renderOverview|hours chart|stats + library|overview|admin:read|overview and insights|G11 row assertions: overview cards L1201-L1204; overview and insights: L173|Verified|
|C014|Overview|renderOverview|new people chart|stats + library|overview|admin:read|overview and insights|G11 row assertions: overview cards L1201-L1202; panel calculations: L694|Verified|
|C015|Overview|renderOverview|reports chart|stats + library|overview|admin:read|overview and insights|G11 row assertions: overview cards L1201-L1202; panel calculations: L695|Verified|
|C016|Overview|renderOverview|7/30/90 comparisons|stats + library|overview|admin:read|overview and insights|overview and insights: L175 (null previous); panel calculations: L693 (change)|Verified|
|C017|Insights|renderInsights|period|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1208, L1210|Verified|
|C018|Insights|renderInsights|usage|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1209, L1210|Verified|
|C019|Insights|renderInsights|engagement|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1209, L1211|Verified|
|C020|Insights|renderInsights|funnel|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1213|Verified|
|C021|Insights|renderInsights|drop-offs|stats|insights|admin:read|overview and insights|overview and insights: L181; G11 row assertions: overview cards L1217|Verified|
|C022|Insights|renderInsights|retention|stats|insights|admin:read|overview and insights|overview and insights: L183|Verified|
|C023|Insights|renderInsights|cohorts|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1219, L1220|Verified|
|C024|Insights|renderInsights|sources|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1221, L1222|Verified|
|C025|Insights|renderInsights|campaigns|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1223|Verified|
|C026|Insights|renderInsights|devices|stats|insights|admin:read|overview and insights|overview and insights: L182; G11 row assertions: overview cards L1226|Verified|
|C027|Insights|renderInsights|OS|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1224|Verified|
|C028|Insights|renderInsights|browsers|stats|insights|admin:read|overview and insights|G11 row assertions: overview cards L1225|Verified|
|C029|People|renderPeople|search|stats|people|admin:read|people, members|G11 row assertions: people search L1271-L1273|Verified|
|C030|People|renderPeople|kind filter|stats|people|admin:read|people, members|G11 row assertions: people search L1276-L1279|Verified|
|C031|People|renderPeople|sort|stats|people|admin:read|people, members|G11 row assertions: people search L1281, L1283-L1286|Verified|
|C032|People|renderPeople|direction|stats|people|admin:read|people, members|G11 row assertions: people search L1282, L1286|Verified|
|C033|People|renderPeople|pagination|stats|people|admin:read|people, members|G11 row assertions: people search L1289, L1290; people, members, backups: L192|Verified|
|C034|People|renderPeople|detail|stats|people|admin:read|people, members|G11 row assertions: people search L1296|Verified|
|C035|People|renderPeople|activity|stats|people|admin:read|people, members|G11 row assertions: people search L1296 (first, last, seconds, sessions, days)|Verified|
|C036|People|renderPeople|linked IDs|stats|people|admin:read|people, members|people, members, backups: L190; G11 row assertions: people search L1300|Verified|
|C037|People|renderPeople|plan sources|stats|people|admin:read|people, members|G11 row assertions: people search L1301-L1303|Verified|
|C038|People|renderPeople|cloud usage|stats|people|admin:read|people, members|G11 row assertions: people search L1304|Verified|
|C039|People|renderPeople|errors|stats|people|admin:read|people, members|G11 row assertions: people search L1305, L1306|Verified|
|C040|People|give|grant|cloud|gift|admin:write + confirmation|gift: write scope|production createApp L489; gift: write scope L272|Verified|
|C041|People|give|revoke|cloud|gift|admin:write + confirmation|gift: write scope|G11 row assertions: report filters L1369|Verified|
|C042|People|showBackups|list|backups|backups|admin:read|people, members|people, members, backups: L194|Verified|
|C043|People|restoreBackup|restore selected without overwrite|backups|restore|admin:write + confirmation|a cloud file that exists again|a cloud file that exists again L337; C220 Restore copies on the store side; link_member, restore, set_states and answer L310|Verified|
|C044|Members|renderMembers|integration|members|members|admin:read|people, members|G11 row assertions: people search L1309|Verified|
|C045|Members|renderMembers|webhook|members|members|admin:read|people, members|G11 row assertions: people search L1310|Verified|
|C046|Members|renderMembers|level|members|members|admin:read|people, members|G11 row assertions: people search L1311, L1312|Verified|
|C047|Members|renderMembers|expiry|members|members|admin:read|people, members|G11 row assertions: people search L1313|Verified|
|C048|Members|renderMembers|links|members|members|admin:read|people, members|G11 row assertions: people search L1314|Verified|
|C049|Members|renderMembers|search|members|members|admin:read|people, members|G11 row assertions: people search L1316|Verified|
|C050|Members|linkMember|link|member-link|link_member|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L311|Verified|
|C051|Members|linkMember|unlink|member-link|link_member|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L311 (member null)|Verified|
|C052|Errors|renderErrors|state|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1347, L1348|Verified|
|C053|Errors|renderErrors|sent|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1349, L1350|Verified|
|C054|Errors|renderErrors|person|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1351|Verified|
|C055|Errors|renderErrors|linked browsers|stats + errors|investigate|admin:read|panel calculations:|investigate, report, attachment: L207; G11 row assertions: report filters L1352|Verified|
|C056|Errors|renderErrors|search|stats + errors|investigate|admin:read|panel calculations:|G05 investigate: L818-L820|Verified|
|C057|Errors|renderErrors|groups|stats + errors|investigate|admin:read|panel calculations:|G05 investigate: L828-L830; panel calculations: L707|Verified|
|C058|Errors|renderErrors|time range|stats + errors|investigate|admin:read|panel calculations:|panel calculations: L711; G05 investigate: L844, L845|Verified|
|C059|Errors|renderErrors|browser|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1353|Verified|
|C060|Errors|renderErrors|engine|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1354|Verified|
|C061|Errors|renderErrors|channel|stats + errors|investigate|admin:read|panel calculations:|panel calculations: L710|Verified|
|C062|Errors|renderErrors|version|stats + errors|investigate|admin:read|panel calculations:|G11 row assertions: report filters L1355; G05 investigate: L830|Verified|
|C063|Errors|renderErrors|affected players|stats + errors|investigate|admin:read|panel calculations:|panel calculations: L708|Verified|
|C064|Errors|renderErrors|Chrome crashes|stats + errors|investigate|admin:read|panel calculations:|panel calculations: L706; G05 investigate: L831; G11 row assertions: report filters L1358 (per-report match)|Verified|
|C065|Errors|renderErrors|multiplayer evidence|stats + errors|investigate|admin:read|investigate, report|G05 investigate: L819 (log lines); investigate, report, attachment: L211|Verified|
|C066|Errors|openReport|full report|report|report|admin:read|panel calculations:|investigate, report, attachment: L210, L211; G11 row assertions: report filters L1361|Verified|
|C067|Errors|openReport|logs|report|report|admin:read|panel calculations:|investigate, report, attachment: L211|Verified|
|C068|Errors|openReport|copy and export|report|report|admin:read|panel calculations:|panel calculations: L714|Verified|
|C069|Errors|openReport|answer delivery|report|report|admin:read|panel calculations:|G11 row assertions: report filters L1362, L1363|Verified|
|C070|Errors|openReport|seen|report|report|admin:read|panel calculations:|panel calculations: L713|Verified|
|C071|Errors|openReport|submitted file|report-save|attachment|admin:read|investigate, report|investigate, report, attachment: L216-L218|Verified|
|C072|Errors|openReport|automatic save|report-save|attachment|admin:read|opening and bulk|opening and bulk safety L527, L532|Verified|
|C073|Errors|renderErrors|running games|online-running|online|admin:read|SDK call and staging|SDK call and staging L135 (relay answer stubbed)|Verified|
|C074|Errors|saveStates|single|errors|set_states|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L313; SDK integration through real panel services L760|Verified|
|C075|Errors|saveStates|selected|errors|set_states|admin:write + confirmation|link_member, restore|G11 row assertions: report filters L1365|Verified|
|C076|Errors|saveStates|shown|errors|set_states|admin:write + confirmation|link_member, restore|G11 row assertions: report filters L1367|Verified|
|C077|Errors|saveStates|all six states|errors|set_states|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L313|Verified|
|C078|Errors|saveAnswer|create|report-answer|answer|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L315; SDK integration through real panel services L759|Verified|
|C079|Errors|saveAnswer|edit|report-answer|answer|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L315|Verified|
|C080|Errors|saveAnswer|remove|report-answer|answer|admin:write + confirmation|link_member, restore|link_member, restore, set_states and answer L315 (empty text)|Verified|
|C081|Library|renderLibrary|metadata|library|databases|admin:read|databases, backgrounds|G11 row assertions: library metadata L1403; databases, backgrounds, early and draw: L239|Verified|
|C082|Library|renderLibrary|card state|library|databases|admin:read|databases, backgrounds|G11 row assertions: library metadata L1404|Verified|
|C083|Library|renderLibrary|availability|library|databases|admin:read|databases, backgrounds|G11 row assertions: library metadata L1405|Verified|
|C084|Library|renderLibrary|stage ZIP|library|database|admin:write + confirmation|upload, database|G07 interrupted picture batches L1007 (stage staged); upload, database, background, opening: L381|Verified|
|C085|Library|renderLibrary|validate|library|database|admin:write + confirmation|upload, database|upload, database, background, opening: L366 (422, called at L369)|Verified|
|C086|Library|renderLibrary|finalize|library|database|admin:write + confirmation|upload, database|SDK integration through real panel services L780; upload, database, background, opening: L381|Verified|
|C087|Library|renderLibrary|edit|library|database|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1419|Verified|
|C088|Library|renderLibrary|remove|library|database|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1421|Verified|
|C089|Library|renderLibrary|missing cards|library|database|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1424, L1426|Verified|
|C090|Library|renderLibrary|progress|library|database|admin:write + confirmation|upload, database|G07 interrupted picture batches L967-L976, L1007|Verified|
|C091|Backgrounds|renderBackgrounds|sets|backgrounds|backgrounds|admin:read|databases, backgrounds|SDK integration through real panel services L784; databases, backgrounds, early and draw: L240|Verified|
|C092|Backgrounds|renderBackgrounds|pictures|backgrounds|backgrounds|admin:read|databases, backgrounds|databases, backgrounds, early and draw: L240; SDK integration through real panel services L784|Verified|
|C093|Backgrounds|renderBackgrounds|create|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (create); SDK integration through real panel services L784|Verified|
|C094|Backgrounds|renderBackgrounds|rename|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (rename)|Verified|
|C095|Backgrounds|renderBackgrounds|publish|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (publish)|Verified|
|C096|Backgrounds|renderBackgrounds|unpublish|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (unpublish)|Verified|
|C097|Backgrounds|renderBackgrounds|upload multiple|backgrounds|background|admin:write + confirmation|upload, database|upload, database, background, opening: L388; SDK integration through real panel services L784|Verified|
|C098|Backgrounds|renderBackgrounds|thumbnails|backgrounds|background|admin:write + confirmation|upload, database|upload, database, background, opening: L388; G07 interrupted picture batches L977|Verified|
|C099|Backgrounds|renderBackgrounds|remove picture|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (remove_picture), L1440|Verified|
|C100|Backgrounds|renderBackgrounds|delete set|backgrounds|background|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1437 (delete)|Verified|
|C101|Early|loadEarly|features|early|early|admin:read|databases, backgrounds|databases, backgrounds, early and draw: L242|Verified|
|C102|Early|loadEarly|databases|early|early|admin:read|databases, backgrounds|databases, backgrounds, early and draw: L243|Verified|
|C103|Early|loadEarly|dates|early|early|admin:read|databases, backgrounds|SDK integration through real panel services L786|Verified|
|C104|Early|loadEarly|permanent restrictions|early|early|admin:read|databases, backgrounds|databases, backgrounds, early and draw: L242; upload, database, background, opening: L403 (isError)|Verified|
|C105|Early|loadEarly|change date|early|opening|admin:write + confirmation|upload, database|SDK integration through real panel services L786 (feature); G11 row assertions: library metadata L1443 (database)|Verified|
|C106|Early|loadEarly|open now|early|opening|admin:write + confirmation|upload, database|G11 row assertions: library metadata L1445|Verified|
|C107|Draw|loadDraw|status|draw|draw|admin:read|databases, backgrounds|SDK integration through real panel services L788; G11 row assertions: draw eligibility L1491|Verified|
|C108|Draw|loadDraw|eligibility|draw|draw|admin:read|databases, backgrounds|G11 row assertions: draw eligibility L1485; databases, backgrounds, early and draw: L245|Verified|
|C109|Draw|loadDraw|participants|draw|draw|admin:read|databases, backgrounds|G11 row assertions: draw eligibility L1485|Verified|
|C110|Draw|loadDraw|history|draw|draw|admin:read|databases, backgrounds|G11 row assertions: draw eligibility L1487|Verified|
|C111|Draw|loadDraw|usage|draw|draw|admin:read|databases, backgrounds|G11 row assertions: draw eligibility L1488|Verified|
|C112|Draw|loadDraw|registrations|draw|draw|admin:read|databases, backgrounds|databases, backgrounds, early and draw: L246|Verified|
|C113|Draw|loadDraw|pause|draw|draw_action|admin:write + confirmation|draw_action:|draw_action: L424; SDK integration through real panel services L788|Verified|
|C114|Draw|loadDraw|resume|draw|draw_action|admin:write + confirmation|draw_action:|draw_action: L424|Verified|
|C115|Draw|loadDraw|skip|draw|draw_action|admin:write + confirmation|draw_action:|draw_action: L424|Verified|
|C116|Draw|loadDraw|unskip|draw|draw_action|admin:write + confirmation|draw_action:|draw_action: L424|Verified|
|C117|Draw|loadDraw|draw pending|draw|draw_action|admin:write + confirmation|draw_action:|draw_action: L431, L432|Verified|
|C118|Overview|renderAll|refresh active data|stats|overview|admin:read|overview and insights|G11 row assertions: overview cards L1231-L1233|Verified|
|C119|People|renderPeople|show linked browsers|stats|people|admin:read|people, members|G11 row assertions: people search L1293; people, members, backups: L192|Verified|
|C120|People|detailHtml|copy account ID or email|stats|people|admin:read|people, members|G11 row assertions: people search L1296 (id and email)|Verified|
|C121|Errors|renderErrors|state and sent counts|errors|investigate|admin:read|panel calculations:|G05 investigate: L826, L827|Verified|
|C122|Errors|renderErrors|answer availability and seen|errors|report|admin:read|panel calculations:|G11 row assertions: report filters L1362, L1363; panel calculations: L713|Verified|
|C123|Errors|renderErrors|clear filters and page through results|errors|investigate|admin:read|panel calculations:|G05 investigate: L833-L837, L840|Verified|
|C124|Errors|renderPicked|retrieve confirmed batch outcome|MCP outcome|operation|admin:write|gift: write scope|gift: write scope L273; G07 interrupted picture batches L965-L967|Verified|
|C125|Library|renderLibrary|title card image|indexed image lookup|panel_image|admin:read|panel thumbnails|G11 row assertions: library metadata L1411, L1413; panel thumbnails L505|Verified|
|C126|Library|renderLibrary|default UTC opening|library|databases|admin:read|panel thumbnails|G11 row assertions: draw eligibility L1493; panel thumbnails L499|Verified|
|C127|Library|renderLibrary|one-use validated ZIP transfer|PUT /mcp/admin/upload/{id}|upload|admin:write|upload, database|G07 interrupted picture batches L1016-L1018; upload, database, background, opening: L366|Verified|
|C128|Backgrounds|renderBackgrounds|one-use validated picture transfer|PUT /mcp/admin/upload/{id}|upload|admin:write|upload, database|G07 interrupted picture batches L980, L981|Verified|
|C129|Backgrounds|renderBackgrounds|view thumbnails|indexed image lookup|panel_image|admin:read|panel thumbnails|G11 row assertions: library metadata L1412, L1413; panel thumbnails L505|Verified|
|C130|Draw|loadDraw|rules link|draw-rules|draw|admin:read|opening and bulk|opening and bulk safety L524|Verified|
|C131|Draw|loadDraw|paying winner count|draw|draw|admin:read|databases, backgrounds|G11 row assertions: draw eligibility L1489|Verified|
|C132|Errors|saveCause|state of a whole cause|errors|set_states|admin:write + confirmation|SDK integration|SDK integration through real panel services|Verified|
|C133|Errors|causeHtml|causes, marks and history|stats + errors|investigate|admin:read|SDK integration|SDK integration through real panel services|Verified|
|C134|Polls|loadPolls|each poll's state and counts|polls|polls|admin:read|polls: the counts|polls: the counts of the panel, as they are|Verified|

## Audit result

|Tab|Mapped|Verified|Partial|Missing|Blocked|Registered tools used|
|---|---:|---:|---:|---:|---:|---|
|Overview|17|17|0|0|0|overview|
|Insights|12|12|0|0|0|insights|
|People|17|17|0|0|0|people, gift, backups, restore|
|Members|8|8|0|0|0|members, link_member|
|Errors|35|35|0|0|0|investigate, report, attachment, online, set_states, answer, operation|
|Library|13|13|0|0|0|databases, database, upload, panel_image|
|Backgrounds|12|12|0|0|0|backgrounds, background, upload, panel_image|
|Early|6|6|0|0|0|early, opening|
|Draw|13|13|0|0|0|draw, draw_action|

Mapped: 133. Verified: 133. Partial: 0. Missing: 0. Blocked: 0.

Before the G11 assertions (the tests named `G11 row assertions:`), 63 rows were verified, 40 partial and 28 missing. A recheck of the nine tabs in admin.html found no user-visible capability without a row. All 131 rows reference available tools. The registry has 25 names, including 14 with read-only access. The approval status lookup and temporary file handles are shared facilities. C073 uses a stubbed relay answer. C071 and C072 use a stubbed store and cloud save stream.

## Boundaries

- Report searches use the retained index. A search string checks the logs of every candidate (at most the 1000 newest) before paging. The result's `counts` gives candidates, matched, unavailable and truncated. Follow every offset and inspect unavailable keys before drawing conclusions. Older live entries can lack a game version. A missing game is unknown. Chrome counts cover the site, not a filtered time series. A report correlation does not establish who caused a crash or whether a multiplayer join succeeded.
- The panel's release history limits 90-day comparisons. A missing prior period remains null. Membership and draw eligibility may be unknown during account-service outages.
- Processing updates are stage or picture counts. The client measures upload bytes. A browser-ready receipt is not proof of publication. Reread the target after approval. Conditional storage claims prevent replay of one approval. Separate operations remain subject to the underlying services' concurrency behavior. A partial batch cannot be rolled back atomically.
- This audit covers the admin panel. The preview-only date switch in game Help, support credentials, game engine and relay administration are outside it.
