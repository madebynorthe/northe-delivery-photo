# Formatura do ABC — experiências individuais

Cliente Bebê a Bá, evento ABC 2026. Seis páginas independentes, com 185 fotografias no total.

## Implementação

Arte azul, amarela e vermelha aprovada, introdução animada com redução de movimento, galeria masonry com proporções originais e horizontais distribuídas. Cada exportação inclui apenas o álbum correspondente. Modal com foto inteira, gestos, zoom, teclado e downloads.

As miniaturas ficam visíveis sem depender de IntersectionObserver. Uma falha de miniatura tenta a prévia; se ela também falhar, o botão permite recarregar. Os arquivos de imagem foram decodificados individualmente: 370 versões válidas.

## Execução e exportação

Requer Node.js 22+ e as fotos locais. `npm ci`, `node scripts/restore-exported.mjs CAMINHO_PARA_SITES`, `npm run dev -- --port 4181`. As exportações completas ficam no pacote de entrega local. As fotos, os nomes dos alunos, os IDs do Drive e os metadados dos álbuns permanecem no pacote local, fora do repositório público.

Exportar: `node scripts/export-individual.mjs DESTINO`. Validar: `node --test tests/album.test.mjs tests/mosaic.test.mjs`, `npm run test:sites` e `python3 scripts/verify-delivery.py DESTINO http://127.0.0.1:4182`.

## Publicação pendente

Repositório canônico: madebynorthe/northe-delivery-photo. A implementação está em `clients/abc-2026`, preservando o site e o fluxo existentes na raiz.

Domínio identificado: madebynorthe.com.br, equipe Vercel team_tbgoPCdXUJ4Ejrm6p7AxB5mp. A conexão consulta a conta, mas a criação do projeto foi recusada com HTTP 403. O painel no navegador exige login. O domínio usa DNS externo (Registro.br) e ainda não possui apontamento válido para a Vercel. Não existe publicação confirmada desta versão.

Os ZIPs e originais somam aproximadamente 1,7 GB. A publicação deve usar armazenamento adequado para downloads, preservando os originais, e não copiar esse volume para um upload estático limitado. Verificar publicação, DNS, 185 fotos e downloads antes de compartilhar os endereços finais.
