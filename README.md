# 3D QR Menu

## Preview
    node serve.js
Open http://localhost:5500. To try it on a phone, use the Wi-Fi address it prints.

## Make it yours
Edit `menu.js`: restaurant name, currency, dishes and prices.

## Put it online (needed for customers)
Upload this whole folder to any static host, for example by dragging it onto
https://app.netlify.com/drop, or with GitHub Pages or Cloudflare Pages.

## Print the QR codes
Open `qr.html` on your online address, type the menu address, print.
Each table gets its own code, and the table number shows on the order screen.

## Show your real food
The dishes are drawn by code, not photographs of your food. For a true copy,
scan a dish with a phone 3D scanning app, export it as `.glb` (under 5 MB is best),
put it in `models/`, and add `glb: 'models/your-dish.glb'` to that item in `menu.js`.



