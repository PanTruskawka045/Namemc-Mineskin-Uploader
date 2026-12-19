# NameMC → MineSkin

Upload skins from NameMC to MineSkin without leaving the page. Copy the texture value and signature, open the MineSkin link, or download the original PNG.

Works on skin pages and player profiles. The interface uses English or Polish based on your browser's language.

![MineSkin result with texture and signature Copy buttons](.docs/results.png)

## Installation

Requires desktop Chrome 120+ or a compatible Chromium browser, such as Edge, Brave or Opera.

1. Download the ZIP from the latest [release](../../releases/latest) under **Assets** and extract it.
2. Open your browser's extensions page:

   | Browser          | Address               |
   |------------------|-----------------------|
   | Chrome           | `chrome://extensions` |
   | Edge             | `edge://extensions`   |
   | Brave            | `brave://extensions`  |
   | Opera / Opera GX | `opera://extensions`  |

3. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
4. Refresh any NameMC tabs that were already open.

Keep the extracted folder in place: the browser loads the extension from that location.

## MineSkin API key

Uploads need an API key. **Download PNG** works without a key or an upload.

1. Open the extension from your browser's extensions menu or toolbar, or click **Settings / API key** in the dialog on NameMC.
2. [Create a MineSkin API key](https://account.mineskin.org/keys).
3. Paste it into **MineSkin API key** without the `Bearer` prefix and click **Save**.

<details>
<summary>Settings screenshot</summary>

![API key settings and skin cache controls](.docs/options.png)

</details>

## Usage

1. Open a skin page or player profile on [NameMC](https://namemc.com/).
2. Select the skin in the viewer, then click the **cloud upload button** marked in red below.
3. Click **Upload to MineSkin** and wait for the result.
4. Use **Copy** beside **Texture (value)** or **Signature**, or click **Open skin in MineSkin**.

![Cloud upload button beside the NameMC skin viewer, highlighted in red](.docs/player-profile.png)

Results are cached locally. Reopening the dialog restores saved results or checks pending MineSkin jobs.

## Storage and privacy

Your API key stays in local browser storage, without sync, and is sent only to `api.mineskin.org`. Uploads send MineSkin the selected skin's NameMC image URL. Generated skins are **unlisted**, so anyone with the link can view them.

The cache holds MineSkin links, texture values, signatures and pending job IDs. **Clear all cache** in settings removes them and keeps your API key. To remove the key, empty its field and click **Save**.
