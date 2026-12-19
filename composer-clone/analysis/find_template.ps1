# confirm the one "missing" ref in audit was just a template literal
Select-String -Path "E:\Sky Cotl Music\clone\_app\immutable\chunks\*.js" -Pattern 'blog/posts/\$\{e\.relativeUrl\}' | Select-Object -First 5 | ForEach-Object { $_.Filename + ':' + $_.LineNumber }
