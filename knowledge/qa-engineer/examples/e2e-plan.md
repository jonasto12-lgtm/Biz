# Example: end-to-end checks

1. Open `/`, enter price 1,000,000, SDE 300,000, NAICS 811210. Expect multiple 3.33x, DSCR 1.49x amber, notice visible.
2. Enter price 2,100,000. Expect "Over $2M cap" chip with text, not color only.
3. Go offline (context.setOffline(true)), reload: analyzer still computes.
4. Visit `/agents.html` signed out: sign-in screen, no agent list.
5. Run axe on every page: zero violations.
