import urllib.request
import uuid

def post_multipart(url, files):
    boundary = uuid.uuid4().hex
    data = []
    for key, (filename, content) in files.items():
        data.append(f'--{boundary}')
        data.append(f'Content-Disposition: form-data; name="{key}"; filename="{filename}"')
        data.append('Content-Type: text/csv')
        data.append('')
        data.append(content)
    data.append(f'--{boundary}--')
    data.append('')
    body = '\r\n'.join(data).encode('utf-8')
    req = urllib.request.Request(url, data=body)
    req.add_header('Content-Type', f'multipart/form-data; boundary={boundary}')
    with urllib.request.urlopen(req) as response:
        return response.read().decode('utf-8')

with open('C:/Users/ajite/Downloads/JSM/test_data/perceptual.csv', 'r') as f:
    perc = f.read()
with open('C:/Users/ajite/Downloads/JSM/test_data/preference.csv', 'r') as f:
    pref = f.read()

res = post_multipart('http://localhost:8000/api/map', {
    'perceptual_file': ('perceptual.csv', perc),
    'preference_file': ('preference.csv', pref)
})

print(res[:2000])
if "NaN" in res:
    print("WARNING: NaN found")
