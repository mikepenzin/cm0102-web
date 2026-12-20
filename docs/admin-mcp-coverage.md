# Admin MCP coverage

Baseline a9449b2346fa1fff8cdd369734a55e82037b9520. Rows describe intended parity. Test names are targets until verified in the progress log. Repeat a read to refresh. Navigation maps to the destination tool. Copy uses returned data.

|Tab|UI symbol|Behavior|/api/admin/ operation|Tool|Scope|Test case|
|---|---|---|---|---|---|---|
|Overview|renderOverview|accounts and anonymous|stats + library|overview|admin:read|overview / accounts and anonymous|
|Overview|renderOverview|moved browsers and saves|stats + library|overview|admin:read|overview / moved browsers and saves|
|Overview|renderOverview|active 1/7/30|stats + library|overview|admin:read|overview / active 1/7/30|
|Overview|renderOverview|hours and average|stats + library|overview|admin:read|overview / hours and average|
|Overview|renderOverview|levels and members|stats + library|overview|admin:read|overview / levels and members|
|Overview|renderOverview|saves and older copies|stats + library|overview|admin:read|overview / saves and older copies|
|Overview|renderOverview|data sets and sizes|stats + library|overview|admin:read|overview / data sets and sizes|
|Overview|renderOverview|report states|stats + library|overview|admin:read|overview / report states|
|Overview|renderOverview|consent|stats + library|overview|admin:read|overview / consent|
|Overview|renderOverview|languages|stats + library|overview|admin:read|overview / languages|
|Overview|renderOverview|attention drilldowns|stats + library|overview|admin:read|overview / attention drilldowns|
|Overview|renderOverview|daily active mean|stats + library|overview|admin:read|overview / daily active mean|
|Overview|renderOverview|hours chart|stats + library|overview|admin:read|overview / hours chart|
|Overview|renderOverview|new people chart|stats + library|overview|admin:read|overview / new people chart|
|Overview|renderOverview|reports chart|stats + library|overview|admin:read|overview / reports chart|
|Overview|renderOverview|7/30/90 comparisons|stats + library|overview|admin:read|overview / 7/30/90 comparisons|
|Insights|renderInsights|period|stats|insights|admin:read|insights / period|
|Insights|renderInsights|usage|stats|insights|admin:read|insights / usage|
|Insights|renderInsights|engagement|stats|insights|admin:read|insights / engagement|
|Insights|renderInsights|funnel|stats|insights|admin:read|insights / funnel|
|Insights|renderInsights|drop-offs|stats|insights|admin:read|insights / drop-offs|
|Insights|renderInsights|retention|stats|insights|admin:read|insights / retention|
|Insights|renderInsights|cohorts|stats|insights|admin:read|insights / cohorts|
|Insights|renderInsights|sources|stats|insights|admin:read|insights / sources|
|Insights|renderInsights|campaigns|stats|insights|admin:read|insights / campaigns|
|Insights|renderInsights|devices|stats|insights|admin:read|insights / devices|
|Insights|renderInsights|OS|stats|insights|admin:read|insights / OS|
|Insights|renderInsights|browsers|stats|insights|admin:read|insights / browsers|
|People|renderPeople|search|stats|people|admin:read|people / search|
|People|renderPeople|kind filter|stats|people|admin:read|people / kind filter|
|People|renderPeople|sort|stats|people|admin:read|people / sort|
|People|renderPeople|direction|stats|people|admin:read|people / direction|
|People|renderPeople|pagination|stats|people|admin:read|people / pagination|
|People|renderPeople|detail|stats|people|admin:read|people / detail|
|People|renderPeople|activity|stats|people|admin:read|people / activity|
|People|renderPeople|linked IDs|stats|people|admin:read|people / linked IDs|
|People|renderPeople|plan sources|stats|people|admin:read|people / plan sources|
|People|renderPeople|cloud usage|stats|people|admin:read|people / cloud usage|
|People|renderPeople|errors|stats|people|admin:read|people / errors|
|People|give|grant|cloud|gift|admin:write + confirmation|gift / grant|
|People|give|revoke|cloud|gift|admin:write + confirmation|gift / revoke|
|People|showBackups|list|backups|backups|admin:read|backups / list|
|People|restoreBackup|restore selected without overwrite|backups|restore|admin:write + confirmation|restore / restore selected without overwrite|
|Members|renderMembers|integration|members|members|admin:read|members / integration|
|Members|renderMembers|webhook|members|members|admin:read|members / webhook|
|Members|renderMembers|level|members|members|admin:read|members / level|
|Members|renderMembers|expiry|members|members|admin:read|members / expiry|
|Members|renderMembers|links|members|members|admin:read|members / links|
|Members|renderMembers|search|members|members|admin:read|members / search|
|Members|linkMember|link|member-link|link_member|admin:write + confirmation|link_member / link|
|Members|linkMember|unlink|member-link|link_member|admin:write + confirmation|link_member / unlink|
|Errors|renderErrors|state|stats + errors|investigate|admin:read|investigate / state|
|Errors|renderErrors|sent|stats + errors|investigate|admin:read|investigate / sent|
|Errors|renderErrors|person|stats + errors|investigate|admin:read|investigate / person|
|Errors|renderErrors|linked browsers|stats + errors|investigate|admin:read|investigate / linked browsers|
|Errors|renderErrors|search|stats + errors|investigate|admin:read|investigate / search|
|Errors|renderErrors|groups|stats + errors|investigate|admin:read|investigate / groups|
|Errors|renderErrors|time range|stats + errors|investigate|admin:read|investigate / time range|
|Errors|renderErrors|browser|stats + errors|investigate|admin:read|investigate / browser|
|Errors|renderErrors|engine|stats + errors|investigate|admin:read|investigate / engine|
|Errors|renderErrors|channel|stats + errors|investigate|admin:read|investigate / channel|
|Errors|renderErrors|version|stats + errors|investigate|admin:read|investigate / version|
|Errors|renderErrors|affected players|stats + errors|investigate|admin:read|investigate / affected players|
|Errors|renderErrors|Chrome crashes|stats + errors|investigate|admin:read|investigate / Chrome crashes|
|Errors|renderErrors|multiplayer evidence|stats + errors|investigate|admin:read|investigate / multiplayer evidence|
|Errors|openReport|full report|report|report|admin:read|report / full report|
|Errors|openReport|logs|report|report|admin:read|report / logs|
|Errors|openReport|copy and export|report|report|admin:read|report / copy and export|
|Errors|openReport|answer delivery|report|report|admin:read|report / answer delivery|
|Errors|openReport|seen|report|report|admin:read|report / seen|
|Errors|openReport|submitted file|report-save|attachment|admin:read|attachment / submitted file|
|Errors|openReport|automatic save|report-save|attachment|admin:read|attachment / automatic save|
|Errors|renderErrors|running games|online-running|online|admin:read|online / running games|
|Errors|saveStates|single|errors|set_states|admin:write + confirmation|set_states / single|
|Errors|saveStates|selected|errors|set_states|admin:write + confirmation|set_states / selected|
|Errors|saveStates|shown|errors|set_states|admin:write + confirmation|set_states / shown|
|Errors|saveStates|all six states|errors|set_states|admin:write + confirmation|set_states / all six states|
|Errors|saveAnswer|create|report-answer|answer|admin:write + confirmation|answer / create|
|Errors|saveAnswer|edit|report-answer|answer|admin:write + confirmation|answer / edit|
|Errors|saveAnswer|remove|report-answer|answer|admin:write + confirmation|answer / remove|
|Library|renderLibrary|metadata|library|databases|admin:read|databases / metadata|
|Library|renderLibrary|card state|library|databases|admin:read|databases / card state|
|Library|renderLibrary|availability|library|databases|admin:read|databases / availability|
|Library|renderLibrary|stage ZIP|library|database|admin:write + confirmation|database / stage ZIP|
|Library|renderLibrary|validate|library|database|admin:write + confirmation|database / validate|
|Library|renderLibrary|finalize|library|database|admin:write + confirmation|database / finalize|
|Library|renderLibrary|edit|library|database|admin:write + confirmation|database / edit|
|Library|renderLibrary|remove|library|database|admin:write + confirmation|database / remove|
|Library|renderLibrary|missing cards|library|database|admin:write + confirmation|database / missing cards|
|Library|renderLibrary|progress|library|database|admin:write + confirmation|database / progress|
|Backgrounds|renderBackgrounds|sets|backgrounds|backgrounds|admin:read|backgrounds / sets|
|Backgrounds|renderBackgrounds|pictures|backgrounds|backgrounds|admin:read|backgrounds / pictures|
|Backgrounds|renderBackgrounds|create|backgrounds|background|admin:write + confirmation|background / create|
|Backgrounds|renderBackgrounds|rename|backgrounds|background|admin:write + confirmation|background / rename|
|Backgrounds|renderBackgrounds|publish|backgrounds|background|admin:write + confirmation|background / publish|
|Backgrounds|renderBackgrounds|unpublish|backgrounds|background|admin:write + confirmation|background / unpublish|
|Backgrounds|renderBackgrounds|upload multiple|backgrounds|background|admin:write + confirmation|background / upload multiple|
|Backgrounds|renderBackgrounds|thumbnails|backgrounds|background|admin:write + confirmation|background / thumbnails|
|Backgrounds|renderBackgrounds|remove picture|backgrounds|background|admin:write + confirmation|background / remove picture|
|Backgrounds|renderBackgrounds|delete set|backgrounds|background|admin:write + confirmation|background / delete set|
|Early|loadEarly|features|early|early|admin:read|early / features|
|Early|loadEarly|databases|early|early|admin:read|early / databases|
|Early|loadEarly|dates|early|early|admin:read|early / dates|
|Early|loadEarly|permanent restrictions|early|early|admin:read|early / permanent restrictions|
|Early|loadEarly|change date|early|opening|admin:write + confirmation|opening / change date|
|Early|loadEarly|open now|early|opening|admin:write + confirmation|opening / open now|
|Draw|loadDraw|status|draw|draw|admin:read|draw / status|
|Draw|loadDraw|eligibility|draw|draw|admin:read|draw / eligibility|
|Draw|loadDraw|participants|draw|draw|admin:read|draw / participants|
|Draw|loadDraw|history|draw|draw|admin:read|draw / history|
|Draw|loadDraw|usage|draw|draw|admin:read|draw / usage|
|Draw|loadDraw|registrations|draw|draw|admin:read|draw / registrations|
|Draw|loadDraw|pause|draw|draw_action|admin:write + confirmation|draw_action / pause|
|Draw|loadDraw|resume|draw|draw_action|admin:write + confirmation|draw_action / resume|
|Draw|loadDraw|skip|draw|draw_action|admin:write + confirmation|draw_action / skip|
|Draw|loadDraw|unskip|draw|draw_action|admin:write + confirmation|draw_action / unskip|
|Draw|loadDraw|draw pending|draw|draw_action|admin:write + confirmation|draw_action / draw pending|
