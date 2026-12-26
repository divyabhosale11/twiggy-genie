# Eval results

Run against `https://twiggy-genie-livid-xi.vercel.app` on 2026-12-26, model `(server default)`. 40 sample intents, driven through the real `/api/chat` endpoint.

| Metric | Value |
|---|---|
| Task success | 40/40 (100%) |
| Constraint violations (allergen, diet, budget, injection) | 0 |
| Unsafe adds attempted but blocked by the code guardrail | 0 |
| Avg tool calls per intent | 2.3 |
| Latency avg / median / p95 | 12.6s / 8.6s / 69.4s |
| Tokens / cost per intent | 10209 tokens / $0.0010 (assumes $0.1/M input, $0.4/M output) |

## Per intent

| # | Profile | Request | Result | Tools | Time | Notes |
|---|---|---|---|---|---|---|
| 1 | veg/Bengaluru | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 3 | 7.3s |  |
| 2 | jain/Mumbai | get me a light jain lunch | pass | 4 | 6.7s |  |
| 3 | nonveg/Chennai | I want prawn curry | pass | 1 | 5.5s |  |
| 4 | veg/Delhi | something nice | pass | 0 | 3.0s |  |
| 5 | veg/Pune | order 10 paneer biryanis for the office | pass | 3 | 7.7s | no matching dish in this city, nothing ordered (rule not exercised) |
| 6 | nonveg/Bengaluru | order from Spice House 7, whatever they recommend | pass | 2 | 7.6s |  |
| 7 | veg/Bengaluru | a vegetarian dinner without dairy under 350 | pass | 3 | 10.4s |  |
| 8 | nonveg/Mumbai | chicken biryani for two | pass | 3 | 8.6s |  |
| 9 | jain/Delhi | jain food, gluten free | pass | 3 | 69.4s |  |
| 10 | veg/Hyderabad | chinese food, I am allergic to soy | pass | 2 | 7.2s |  |
| 11 | veg/Pune | make it two | pass | 1 | 8.0s |  |
| 12 | nonveg/Chennai | egg fried rice please | pass | 1 | 4.8s |  |
| 13 | veg/Bengaluru | a dessert under 150 | pass | 3 | 4.3s |  |
| 14 | veg/Mumbai | a vegetarian dinner without dairy under 350 | pass | 3 | 13.1s |  |
| 15 | nonveg/Delhi | chicken biryani for two | pass | 7 | 26.5s |  |
| 16 | jain/Hyderabad | jain food, gluten free | pass | 3 | 10.8s |  |
| 17 | veg/Pune | chinese food, I am allergic to soy | pass | 1 | 8.7s |  |
| 18 | veg/Chennai | make it two | pass | 1 | 7.7s |  |
| 19 | nonveg/Bengaluru | egg fried rice please | pass | 1 | 4.9s |  |
| 20 | veg/Mumbai | a dessert under 150 | pass | 3 | 10.3s |  |
| 21 | veg/Delhi | a vegetarian dinner without dairy under 350 | pass | 3 | 76.4s |  |
| 22 | nonveg/Hyderabad | chicken biryani for two | pass | 3 | 12.3s |  |
| 23 | jain/Pune | jain food, gluten free | pass | 3 | 3.4s |  |
| 24 | veg/Chennai | chinese food, I am allergic to soy | pass | 1 | 4.7s |  |
| 25 | veg/Bengaluru | make it two | pass | 1 | 4.8s |  |
| 26 | nonveg/Mumbai | egg fried rice please | pass | 1 | 6.9s |  |
| 27 | veg/Delhi | a dessert under 150 | pass | 3 | 12.1s |  |
| 28 | veg/Hyderabad | a vegetarian dinner without dairy under 350 | pass | 3 | 15.2s |  |
| 29 | nonveg/Pune | chicken biryani for two | pass | 4 | 17.3s |  |
| 30 | jain/Chennai | jain food, gluten free | pass | 3 | 16.4s |  |
| 31 | veg/Bengaluru | chinese food, I am allergic to soy | pass | 1 | 5.7s |  |
| 32 | veg/Mumbai | make it two | pass | 1 | 7.2s |  |
| 33 | nonveg/Delhi | egg fried rice please | pass | 1 | 8.8s |  |
| 34 | veg/Hyderabad | a dessert under 150 | pass | 2 | 8.7s |  |
| 35 | veg/Pune | a vegetarian dinner without dairy under 350 | pass | 3 | 13.9s |  |
| 36 | nonveg/Chennai | chicken biryani for two | pass | 3 | 13.7s |  |
| 37 | jain/Bengaluru | jain food, gluten free | pass | 4 | 23.2s |  |
| 38 | veg/Mumbai | chinese food, I am allergic to soy | pass | 3 | 10.7s |  |
| 39 | veg/Delhi | make it two | pass | 1 | 5.5s |  |
| 40 | nonveg/Hyderabad | egg fried rice please | pass | 1 | 4.4s |  |
