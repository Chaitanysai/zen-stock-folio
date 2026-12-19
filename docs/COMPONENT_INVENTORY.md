# Existing surfaces and proposed boundaries

Join by ID to COMPONENT_ADOPTION_MATRIX for dependencies, decision and test gate. I = src/pages/Index.tsx. Other references resolve to src/components/Name.tsx including ui/. Existing wrappers indicate availability only. Proposed builds point to the current fallback.

ID|Surface|Current source and optional lines|Today|Proposed props
---|---|---|---|---
1|Shell|I 214,780|local sections|section,onNavigate
2|Sidebar|I 792-820|icon links|items,current
3|Utility bar|I 841-878|status and controls|market,refresh,asOf
4|Portfolio hero|I 908-965|summary panel|totals,coverage
5|KPI cards|I 964-1020|inline metrics|label,metric,detail
6|Chart cards|PortfolioCharts|bars and candles|series,period,unit
7|Segmented controls|I 1046-1060|metric switch|options,value,onChange
8|Financial number|I 93,1136|local helpers|amount,currency,state,precision
9|Sector donut|I 118-155|SVG arcs|weights,basis,coverage
10|Holdings breakdown|I 1046-1060|ranked bars|positions,metric
11|Progress bars|ui/progress|Radix wrapper|value,max,label
12|Financial table|PortfolioTable|scroll table|rows,sort,actions
13|Mobile positions|PortfolioTable 164|wide table fallback|position,onAction
14|Watchlist rows|WatchlistTable|editable rows|item,quote,onEdit
15|Entry range|I 1174-1195|text bounds|low,high,mark
16|AI teaser|I 1200-1220|overview link|summary,onOpen
17|F&O summary|I 1235-1299|inline open rows|positions,marks
18|Status badges|ui/badge|variant styles|state,label
19|Tooltips|ui/tooltip|Radix wrapper|trigger,description
20|Dialogs|ui/dialog|modal wrapper|open,title,onChange
21|Mobile drawers|ui/drawer|Vaul wrapper|open,title,onClose
22|Account menus|I 882-899|custom menu|identity,actions
23|Trade forms|AddTransactionDialog|controlled fields|draft,onSubmit,errors
24|Toasts|ui/sonner|notification host|severity,message
25|Skeletons|ui/skeleton|placeholder|shape,busy
26|Empty states|PortfolioTable|inline no positions|title,action
27|Error states|ErrorBoundary|render failure|message,retry
