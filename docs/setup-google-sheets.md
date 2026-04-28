# Setting Up Google Sheets API Integration

This guide walks through configuring a Google Cloud service account to write product data to Google Sheets automatically.

## 1. Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown at the top and select **New Project**.
3. Enter a project name (e.g., `product-intelligence`).
4. Click **Create**.
5. Make sure the new project is selected in the dropdown.

## 2. Enable the Required APIs

Enable both the Sheets API and Drive API (Drive is needed for file access permissions).

### Via Console

1. Go to **APIs & Services > Library** (or visit https://console.cloud.google.com/apis/library).
2. Search for **Google Sheets API** and click **Enable**.
3. Search for **Google Drive API** and click **Enable**.

### Via gcloud CLI

```bash
gcloud services enable sheets.googleapis.com drive.googleapis.com \
  --project=product-intelligence
```

## 3. Create a Service Account and Download Credentials

### Via Console

1. Go to **APIs & Services > Credentials** (or visit https://console.cloud.google.com/apis/credentials).
2. Click **Create Credentials > Service Account**.
3. Fill in:
   - **Name**: `product-intel-sheets` (or similar)
   - **Description**: `Service account for Product Intelligence Sheets integration`
4. Click **Create and Continue**.
5. Skip the optional role assignment (click **Continue**).
6. Skip the optional user access (click **Done**).
7. Click on the newly created service account email.
8. Go to the **Keys** tab.
9. Click **Add Key > Create new key**.
10. Select **JSON** and click **Create**.
11. A JSON file downloads automatically. Save it securely.

### Via gcloud CLI

```bash
# Create service account
gcloud iam service-accounts create product-intel-sheets \
  --display-name="Product Intel Sheets" \
  --project=product-intelligence

# Create and download JSON key
gcloud iam service-accounts keys create ./gsheets-credentials.json \
  --iam-account=product-intel-sheets@product-intelligence.iam.gserviceaccount.com
```

The downloaded JSON file looks like:

```json
{
  "type": "service_account",
  "project_id": "product-intelligence",
  "private_key_id": "abc123...",
  "private_key": "-----BEGIN PRIVATE KEY-----\n...",
  "client_email": "product-intel-sheets@product-intelligence.iam.gserviceaccount.com",
  "client_id": "123456789",
  ...
}
```

Note the `client_email` field -- you will need it in the next step.

## 4. Create a Google Spreadsheet and Share It

1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet.
2. Give it a name (e.g., `Product Intelligence Data`).
3. Click **Share** (top-right).
4. In the **Add people** field, paste the `client_email` from the JSON key file:

   ```
   product-intel-sheets@product-intelligence.iam.gserviceaccount.com
   ```

5. Set the permission to **Editor**.
6. Uncheck "Notify people" (service accounts cannot receive emails).
7. Click **Share**.

Without this sharing step, the service account cannot access the spreadsheet.

## 5. Get the Spreadsheet ID

The spreadsheet ID is in the URL of your Google Sheet:

```
https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms/edit
                                        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                        This is the spreadsheet ID
```

Copy the string between `/d/` and `/edit`.

## 6. Set Environment Variables

### For local development (.env file)

Place the credentials JSON file in a secure location (do NOT commit it to git):

```bash
# Copy credentials to a safe location
cp ~/Downloads/product-intelligence-abc123.json ./secrets/gsheets-credentials.json
```

Add to your `.env` file:

```bash
GOOGLE_SHEETS_CREDS_FILE=./secrets/gsheets-credentials.json
GOOGLE_SHEETS_SPREADSHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
```

Make sure `secrets/` is in your `.gitignore`:

```bash
echo "secrets/" >> .gitignore
```

### For Kubernetes (secrets.yml)

For K8s, you have two options for the credentials file:

#### Option A: Mount as a separate Secret (recommended)

```bash
# Create a secret from the JSON file
kubectl create secret generic gsheets-creds \
  -n product-intel \
  --from-file=credentials.json=./secrets/gsheets-credentials.json
```

Then mount it in your pod spec:

```yaml
volumes:
  - name: gsheets-creds
    secret:
      secretName: gsheets-creds
containers:
  - volumeMounts:
      - name: gsheets-creds
        mountPath: /etc/secrets
        readOnly: true
```

And set the env var:

```yaml
GOOGLE_SHEETS_CREDS_FILE: /etc/secrets/credentials.json
```

#### Option B: Base64-encode in secrets.yml

```bash
# Base64-encode the spreadsheet ID
echo -n '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms' | base64

# Base64-encode the credentials file path
echo -n '/etc/secrets/credentials.json' | base64
```

Update `k8s/secrets.yml`:

```yaml
GOOGLE_SHEETS_SPREADSHEET_ID: <base64-encoded-spreadsheet-id>
GOOGLE_SHEETS_CREDS_FILE: <base64-encoded-path>
```

## 7. Verify the Setup

Test the connection with a quick Python script:

```python
import gspread
from google.oauth2.service_account import Credentials

scopes = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]

creds = Credentials.from_service_account_file(
    "secrets/gsheets-credentials.json",
    scopes=scopes,
)
client = gspread.authorize(creds)

spreadsheet_id = "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
sheet = client.open_by_key(spreadsheet_id).sheet1

# Write a test row
sheet.append_row(["test", "connection", "works"])
print("Successfully wrote to Google Sheet")

# Read it back
rows = sheet.get_all_values()
print(f"Sheet has {len(rows)} rows")
```

Run with:

```bash
pip install gspread google-auth
python test_sheets.py
```

## Troubleshooting

### Error: "The caller does not have permission"

- Verify the spreadsheet is shared with the service account email (step 4).
- Check that both Sheets API and Drive API are enabled (step 2).
- Confirm the credentials JSON file matches the service account that has access.

### Error: "File not found" for credentials

- Use an absolute path for `GOOGLE_SHEETS_CREDS_FILE` in production.
- In K8s, verify the secret is mounted at the expected path.

### Error: "Quota exceeded"

- Google Sheets API has a limit of 300 requests per minute per project.
- Add delays between batch writes if hitting limits.
- Consider batching updates into fewer API calls.

### Error: "Unable to parse range"

- Sheet names with special characters need to be quoted.
- The default first sheet is usually named "Sheet1".

### API not enabled

If you see `Google Sheets API has not been used in project X before or it is disabled`, revisit step 2 and ensure both APIs are enabled for the correct project.
