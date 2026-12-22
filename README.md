# Trilha

Aplicativo pessoal de rotina e estudos em português. O instalador contém os horários e a interface. O código de ativação fica separado do APK. O progresso é particular.

## Primeiro uso

1. Instale o APK assinado usando o procedimento indicado pelo Android. Não compartilhe o link, o código ou a pasta privado.
2. Abra **Ajustes** e escolha **Conectar ao servidor**. Digite o código do arquivo Ativacao-Trilha.txt, com ou sem hífens. A conexão inicial precisa de internet.
3. Ative os lembretes no aplicativo e conceda a permissão de notificações. No modo de economia de energia o Android pode atrasar os alertas. Para reativá-los após forçar a parada, abra o aplicativo novamente.
4. Em **Hoje**, marque e desmarque atividades. As alterações locais aguardam a rede quando necessário. Em **Progresso**, consulte a semana e o histórico. A ação **Sincronizar agora** nos ajustes também atualiza o aparelho.
5. Antes de trocar de aparelho ou desinstalar, confirme a sincronização. Depois reinstale e use o mesmo código. As marcações ainda pendentes, o cronômetro e as preferências de notificações são locais.

## Componentes

- Android nativo em Java e interface empacotada no WebView. API 26 ou superior, alvo 35. Sem bibliotecas nativas específicas de processador. Use Android System WebView atualizado.
- O WebView recebe apenas recursos do próprio APK. A ponte não fornece ao JavaScript o código de acesso. O cliente nativo envia os check-ins usando HTTPS. O token fica cifrado com uma chave do Android Keystore.
- As conclusões e as alterações pendentes são gravadas juntas nas preferências privadas do dispositivo. Uma alteração substitui o estado pendente da mesma tarefa e data. O cliente envia o estado desejado ao servidor e só descarta a versão confirmada. JobScheduler tenta reenviar com rede disponível.
- O backend em server usa Django e Gunicorn. SQLite na VM, sem acesso remoto ao arquivo, banco separado do PostgreSQL. Uma linha por conclusão, com par data e atividade único. Ao desfazer, a conclusão é removida. Os totais de progresso são calculados com base nessas linhas e na rotina.
- Não há contas públicas, anúncios, banco externo, telemetria, S3 nem serviço de notificações externo.

## Desenvolvimento

Abra esta pasta no PyCharm. Aponte o interpretador para o ambiente virtual em ../venv/Scripts/python.exe. O diretório de trabalho do Django é server. As instruções para rodar os testes ficam em [server/README.md](server/README.md).

Os horários ficam em [rotina.json](android/assets/rotina.json). Mantenha os IDs estáveis para preservar a interpretação do histórico. Os horários são locais do aparelho. Os simulados têm referência em 3 de janeiro de 2027, quinzenalmente, com aviso às 8h30 e horário da prova livre.

No Windows, ajuste JAVA_HOME para o JDK e ANDROID_HOME para um Android SDK com plataforma 35 e Build Tools 35.0.1. Execute `python build.py`. O script cria o instalador ../Trilha.apk. Na primeira compilação ele cria a chave e sua senha em ../privado. Guarde uma cópia segura e separada da chave e da senha. Para atualizar o app, preserve a chave e aumente versionCode.

## Operação da VM

O serviço systemd trilha roda como usuário trilha, com porta local 8013. O diretório /opt/trilha contém server, venv, var, acme e public. O arquivo de ambiente é exclusivo do administrador. O Nginx usa um arquivo de site independente e o certificado trilha-rotina do Certbot. Não altere os outros sites da máquina. O nome DNS usa sslip.io e depende da estabilidade do IPv4 da VM. Se precisar alterá-lo, ajuste o host, certificado e o endereço em SyncJob.java e publique um novo APK.

Para diagnóstico use `sudo systemctl status trilha` e `sudo journalctl -u trilha -n 30`. A rota /health confirma acesso ao banco. Para backup use a API sqlite3.Connection.backup e armazene a cópia em local protegido. O banco e o backup na mesma VM não protegem contra perda da máquina.

A ativação usa um código aleatório de 20 caracteres. TRILHA_TOKEN é o SHA-256 hexadecimal dos caracteres ASCII maiúsculos sem separadores. Para revogar acesso, gere outro código aleatório seguro, atualize o token do arquivo de ambiente com a mesma transformação e reinicie apenas trilha. Não publique o token, o código ou arquivos privados no repositório.

