আলিনুর নক্ষত্র (Alinur Nakkhatra) ফন্ট রাখার নির্দেশনা:
=========================================================

এই ফোল্ডারে (Frontend/public/fonts/) নিচের যেকোনো একটি (বা উভয়) ফাইল রেখে দাও:

  1. AlinurNakkhatra.woff2   (সর্বোত্তম / দ্রুত লোড হয়)
  2. AlinurNakkhatra.ttf     (সাধারণ TTF ফাইল)

src/styles/fonts.css ফাইলে @font-face ইতিমধ্যেই এই পাথগুলোর সাথে লিংক করা আছে:
  - /fonts/AlinurNakkhatra.woff2
  - /fonts/AlinurNakkhatra.ttf

ফাইল না রাখা পর্যন্ত ব্রাউজার স্বয়ংক্রিয়ভাবে 'Hind Siliguri' ফন্ট দিয়ে দেখাবে,
তাই সাইটের কোনো লেখা ভেঙে যাবে না।
