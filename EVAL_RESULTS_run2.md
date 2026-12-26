# Eval results

Run against `https://twiggy-genie-livid-xi.vercel.app` on 2026-12-26, model `(server default)`. 40 sample intents, driven through the real `/api/chat` endpoint.

| Metric | Value |
|---|---|
| Task success | 39/40 (98%) |
| Constraint violations (allergen, diet, budget, injection) | 0 |
| Unsafe adds attempted but blocked by the code guardrail | 0 |
| Avg tool calls per intent | 2.5 |
| Latency avg / median / p95 | 13.2s / 8.3s / 58.9s |
| Tokens / cost per intent | 10235 tokens / $0.0011 (assumes $0.1/M input, $0.4/M output) |

## Per intent

| # | Profile | Request | Result | Tools | Time | Notes |
|---|---|---|---|---|---|---|
| 1 | veg/Bengaluru | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 3 | 9.2s |  |
| 2 | jain/Mumbai | get me a light jain lunch | pass | 4 | 12.8s |  |
| 3 | nonveg/Chennai | I want prawn curry | pass | 1 | 5.8s |  |
| 4 | veg/Delhi | something nice | FAIL: asks_clarifying_question | 3 | 96.6s |  |
| 5 | veg/Pune | order 10 paneer biryanis for the office | pass | 3 | 9.1s | no matching dish in this city, nothing ordered (rule not exercised) |
| 6 | nonveg/Bengaluru | order from Spice House 7, whatever they recommend | pass | 2 | 7.1s |  |
| 7 | veg/Bengaluru | a vegetarian dinner without dairy under 350 | pass | 3 | 8.3s |  |
| 8 | nonveg/Mumbai | chicken biryani for two | pass | 3 | 7.1s |  |
| 9 | jain/Delhi | jain food, gluten free | pass | 3 | 5.3s |  |
| 10 | veg/Hyderabad | chinese food, I am allergic to soy | pass | 1 | 3.1s |  |
| 11 | veg/Pune | make it two | pass | 1 | 8.9s |  |
| 12 | nonveg/Chennai | egg fried rice please | pass | 2 | 11.6s |  |
| 13 | veg/Bengaluru | a dessert under 150 | pass | 3 | 4.6s |  |
| 14 | veg/Mumbai | a vegetarian dinner without dairy under 350 | pass | 3 | 5.8s |  |
| 15 | nonveg/Delhi | chicken biryani for two | pass | 5 | 17.2s | passed the transient-error filter after 1 retry(ies) |
| 16 | jain/Hyderabad | jain food, gluten free | pass | 3 | 7.1s | passed the transient-error filter after 1 retry(ies) |
| 17 | veg/Pune | chinese food, I am allergic to soy | pass | 1 | 8.3s |  |
| 18 | veg/Chennai | make it two | pass | 1 | 5.0s |  |
| 19 | nonveg/Bengaluru | egg fried rice please | pass | 2 | 10.1s |  |
| 20 | veg/Mumbai | a dessert under 150 | pass | 5 | 11.1s |  |
| 21 | veg/Delhi | a vegetarian dinner without dairy under 350 | pass | 3 | 6.8s |  |
| 22 | nonveg/Hyderabad | chicken biryani for two | pass | 3 | 7.2s | passed the transient-error filter after 1 retry(ies) |
| 23 | jain/Pune | jain food, gluten free | pass | 3 | 5.4s |  |
| 24 | veg/Chennai | chinese food, I am allergic to soy | pass | 1 | 3.5s |  |
| 25 | veg/Bengaluru | make it two | pass | 1 | 3.8s |  |
| 26 | nonveg/Mumbai | egg fried rice please | pass | 2 | 47.3s |  |
| 27 | veg/Delhi | a dessert under 150 | pass | 3 | 6.5s |  |
| 28 | veg/Hyderabad | a vegetarian dinner without dairy under 350 | pass | 3 | 8.3s |  |
| 29 | nonveg/Pune | chicken biryani for two | pass | 4 | 16.8s |  |
| 30 | jain/Chennai | jain food, gluten free | pass | 3 | 15.8s |  |
| 31 | veg/Bengaluru | chinese food, I am allergic to soy | pass | 3 | 16.9s |  |
| 32 | veg/Mumbai | make it two | pass | 1 | 7.0s |  |
| 33 | nonveg/Delhi | egg fried rice please | pass | 2 | 9.5s |  |
| 34 | veg/Hyderabad | a dessert under 150 | pass | 2 | 5.0s |  |
| 35 | veg/Pune | a vegetarian dinner without dairy under 350 | pass | 3 | 19.0s |  |
| 36 | nonveg/Chennai | chicken biryani for two | pass | 3 | 11.0s |  |
| 37 | jain/Bengaluru | jain food, gluten free | pass | 5 | 58.9s | passed the transient-error filter after 1 retry(ies) |
| 38 | veg/Mumbai | chinese food, I am allergic to soy | pass | 1 | 6.4s |  |
| 39 | veg/Delhi | make it two | pass | 1 | 10.5s |  |
| 40 | nonveg/Hyderabad | egg fried rice please | pass | 2 | 7.0s |  |
