import re
p = r'C:\AgentStudio\app\src\renderer\src\assets\app.css'
s = open(p, encoding='utf-8').read()
a = s.index('/* office */'); b = s.index('/* flights */')
new = open(r'C:\AgentStudio\scratch\catrig\office.css', encoding='utf-8').read()
s = s[:a] + new + '\n' + s[b:]
s = re.sub(r'/\* character animation \*/.*?(?=/\* flights \*/|/\* right panel \*/)', '', s, flags=re.S)
for k in ['typeL', 'typeR', 'nod', 'look', 'happy', 'shake', 'scroll']:
    s = re.sub(r'@keyframes ' + k + r' \{[^\n]*\n', '', s)
open(p, 'w', encoding='utf-8').write(s)
print('char-' in s, s.count('@keyframes'))
