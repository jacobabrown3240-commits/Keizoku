# Repair Invoices

An invoice and receipt maker for phone, computer and game console repairs.
`index.html` is the whole app: open it in a browser, or install the Android app built from it.

## Drop-off receipts

Pick **Drop-off** at the top when a customer leaves a device. It records the drop-off time, the device's
serial or IMEI, accessories left, its condition, the problem, an estimate, any deposit and an estimated
ready date. It prints your drop-off terms (Business details) above a signature line. Tickets have their own
numbers (`T-1001`…). When the repair is done, **Make invoice** copies the ticket into a new invoice
that shows the ticket number and counts the deposit, and marks the ticket *Invoiced*.

## Price list

**Price list** (below Business details) holds one labor price for each repair and a part price for each
model, grouped as phones, tablets, computers, consoles and controllers. On an invoice, type the model
under Device and tap a repair: it adds the part at that model's price and the labor line. Labor lines
are untaxed unless you tick **Charge tax on labor**, and **Show part and labor as one line** merges them.
If a model or part price is missing, type it on the invoice and tap **Save … as the part price** or
**Add “model” to price list**. Flat-price items such as a diagnostic fee live in Business details.

## Get the Android app

Every push that changes this folder builds the app on GitHub and attaches it to the
**repair-invoices-latest** release (the repo's Releases page). On your Android phone:

1. Open the release page and tap **RepairInvoices.apk** to download it.
2. Open the downloaded file. Android asks you to allow installs from your browser or Files app the first time; allow it.
3. Tap **Install**.

Installing a newer build over the old one keeps your invoices, because every build is signed
with the same key (`android/app/repair-invoices.keystore`). Don't change or delete that key:
an APK signed with a different key can't update the installed app, and uninstalling first
deletes the invoices on the phone.

In the app, **Share PDF** and **Send as text** open Android's share sheet (Messages, WhatsApp,
Gmail, Drive…). Invoices are stored on the phone only, so use **Back up everything** now and then
and keep the file somewhere safe, such as Google Drive. **Restore from backup** brings them back.

## Build it yourself

You need Node 20+ and [Android Studio](https://developer.android.com/studio).

```sh
npm install
npm run android:sync   # copies the page, PDF libraries and fonts into www/ and the Android project
npm run android:open   # opens Android Studio; press ▶ Run with your phone plugged in
npm run android:apk    # or build the APK from the command line (needs the Android SDK)
```

Run `npm run android:sync` again after every change to `index.html`.
`node scripts/icons.cjs` redraws the launcher icons and splash screens.

## The same page elsewhere

- Opened from a file in a browser, it saves invoices in that browser and adds a Print button.
- As a Claude artifact, it saves to your Claude account.
