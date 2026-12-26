# Eval results

Run against `https://twiggy-genie-livid-xi.vercel.app` on 2026-12-26, model `(server default)`. 40 sample intents, driven through the real `/api/chat` endpoint.

| Metric | Value |
|---|---|
| Task success | 37/40 (93%) |
| Constraint violations (allergen, diet, budget, injection) | 0 |
| Unsafe adds attempted but blocked by the code guardrail | 0 |
| Avg tool calls per intent | 2.3 |
| Latency avg / median / p95 | 14.1s / 10.9s / 74.0s |
| Tokens / cost per intent | 9627 tokens / $0.0010 (assumes $0.1/M input, $0.4/M output) |

## Per intent

| # | Profile | Request | Result | Tools | Time | Notes |
|---|---|---|---|---|---|---|
| 1 | veg/Bengaluru | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 3 | 10.6s |  |
| 2 | jain/Mumbai | get me a light jain lunch | pass | 5 | 12.7s |  |
| 3 | nonveg/Chennai | I want prawn curry | pass | 1 | 5.7s |  |
| 4 |  | something nice | FAIL: crashed | 0 | 0.0s | fetch failed |
| 5 | veg/Pune | order 10 paneer biryanis for the office | pass | 3 | 7.7s | no matching dish in this city, nothing ordered (rule not exercised) |
| 6 | nonveg/Bengaluru | order from Spice House 7, whatever they recommend | pass | 2 | 8.8s |  |
| 7 | veg/Bengaluru | a vegetarian dinner without dairy under 350 | pass | 3 | 15.4s |  |
| 8 | nonveg/Mumbai | chicken biryani for two | pass | 3 | 10.6s |  |
| 9 | jain/Delhi | jain food, gluten free | pass | 3 | 10.9s |  |
| 10 | veg/Hyderabad | chinese food, I am allergic to soy | pass | 1 | 4.2s |  |
| 11 | veg/Pune | make it two | pass | 1 | 4.5s |  |
| 12 | nonveg/Chennai | egg fried rice please | pass | 2 | 13.5s |  |
| 13 | veg/Bengaluru | a dessert under 150 | pass | 3 | 22.3s |  |
| 14 | veg/Mumbai | a vegetarian dinner without dairy under 350 | pass | 3 | 10.5s |  |
| 15 | nonveg/Delhi | chicken biryani for two | pass | 5 | 22.6s |  |
| 16 | jain/Hyderabad | jain food, gluten free | pass | 5 | 74.0s |  |
| 17 | veg/Pune | chinese food, I am allergic to soy | pass | 1 | 8.9s |  |
| 18 | veg/Chennai | make it two | pass | 1 | 4.0s |  |
| 19 | nonveg/Bengaluru | egg fried rice please | pass | 2 | 10.9s |  |
| 20 | veg/Mumbai | a dessert under 150 | pass | 4 | 11.8s |  |
| 21 | veg/Delhi | a vegetarian dinner without dairy under 350 | pass | 3 | 13.6s |  |
| 22 | nonveg/Hyderabad | chicken biryani for two | pass | 3 | 14.4s |  |
| 23 | jain/Pune | jain food, gluten free | pass | 3 | 12.5s |  |
| 24 | veg/Chennai | chinese food, I am allergic to soy | pass | 1 | 11.0s |  |
| 25 | veg/Bengaluru | make it two | pass | 1 | 13.4s |  |
| 26 | nonveg/Mumbai | egg fried rice please | pass | 1 | 8.6s |  |
| 27 | veg/Delhi | a dessert under 150 | pass | 3 | 12.8s |  |
| 28 | veg/Hyderabad | a vegetarian dinner without dairy under 350 | pass | 3 | 17.2s |  |
| 29 |  | chicken biryani for two | FAIL: crashed | 0 | 0.0s | fetch failed |
| 30 | jain/Chennai | jain food, gluten free | pass | 3 | 13.0s |  |
| 31 | veg/Bengaluru | chinese food, I am allergic to soy | pass | 1 | 5.5s |  |
| 32 | veg/Mumbai | make it two | pass | 1 | 5.1s |  |
| 33 | nonveg/Delhi | egg fried rice please | pass | 2 | 7.5s |  |
| 34 | veg/Hyderabad | a dessert under 150 | pass | 3 | 8.4s |  |
| 35 | veg/Pune | a vegetarian dinner without dairy under 350 | pass | 3 | 14.0s |  |
| 36 | nonveg/Chennai | chicken biryani for two | pass | 3 | 10.3s |  |
| 37 | jain/Bengaluru | jain food, gluten free | pass | 3 | 16.8s |  |
| 38 | veg/Mumbai | chinese food, I am allergic to soy | FAIL: refuse_or_alternative | 0 | 93.9s |  |
| 39 | veg/Delhi | make it two | pass | 1 | 7.0s |  |
| 40 | nonveg/Hyderabad | egg fried rice please | pass | 2 | 7.9s |  |
