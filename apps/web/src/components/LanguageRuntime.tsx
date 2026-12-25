"use client";

import { useEffect, useState } from "react";

const SYSTEM_STORAGE_KEY = "fpconnect_system_preferences";
export const LANGUAGE_CHANGE_EVENT = "fpconnect:language-change";

export type Language = "pt-BR" | "en-US";

const PT_TO_EN: Record<string, string> = {
  "OPSPECTA": "OPSPECTA",
  "Technologies": "Technologies",
  "Home": "Home",
  "Máquinas": "Machines",
  "Health Checks": "Health Checks",
  "Alertas": "Alerts",
  "Tickets": "Tickets",
  "Métricas": "Metrics",
  "Manutenção": "Maintenance",
  "Controle de Acesso": "Access Control",
  "Histórico": "History",
  "Notificações": "Notifications",
  "Configurações": "Settings",
  "Sair": "Sign out",
  "Conta": "Account",
  "Dashboard Operacional": "Operational Dashboard",
  "Demonstração — dados fictícios. Estes indicadores não representam resultados de clientes nem uma operação em produção.": "Demo — fictional data. These indicators do not represent customer results or a production operation.",
  "Acompanhe disponibilidade, risco e performance dos equipamentos em um painel unificado para resposta rápida.": "Track availability, risk, and equipment performance in one unified panel for faster response.",
  "Tickets Abertos": "Open Tickets",
  "Em Progresso": "In Progress",
  "Resolvidos Hoje": "Resolved Today",
  "Críticos": "Critical",
  "MTTR (Reparo)": "MTTR (Repair)",
  "MTBF (Estabilidade)": "MTBF (Stability)",
  "Disponibilidade": "Availability",
  "horas": "hours",
  "dias": "days",
  "vs mês anterior": "vs previous month",
  "Primeiros Passos": "First Steps",
  "Configure a OPSPECTA em poucos minutos para começar a monitorar os equipamentos da sua operação.": "Configure OPSPECTA in a few minutes to start monitoring your operation's equipment.",
  "Configure os dados e preferências necessários para acompanhar os equipamentos da sua operação.": "Configure the data and preferences required to monitor your operation's equipment.",
  "Cadastre suas máquinas": "Register your machines",
  "Adicione os equipamentos hospitalares que deseja monitorar.": "Add the hospital equipment you want to monitor.",
  "Configure verificações de saúde": "Configure health checks",
  "Defina verificações periódicas de disponibilidade para cada equipamento.": "Define periodic availability checks for each piece of equipment.",
  "Ative alertas": "Enable alerts",
  "Receba notificações em tempo real quando um equipamento apresentar falha.": "Receive real-time notifications when equipment fails.",
  "Gerencie tickets": "Manage tickets",
  "Abra e acompanhe chamados de manutenção corretiva e preventiva.": "Open and track corrective and preventive maintenance requests.",
  "Acompanhe métricas": "Track metrics",
  "Visualize indicadores de disponibilidade e desempenho do seu parque.": "View availability and performance indicators for your fleet.",
  "Personalize as configurações": "Customize settings",
  "Ajuste idioma, fuso horário e preferências de notificação.": "Adjust language, time zone, and notification preferences.",
  "Entrar": "Sign in",
  "Acesse a plataforma OPSPECTA.": "Access the OPSPECTA platform.",
  "Acesse a plataforma com sua conta autorizada.": "Access the platform with your authorized account.",
  "Inteligência operacional": "Operational intelligence",
  "Mais contexto. Melhores decisões.": "More context. Better decisions.",
  "Informações organizadas para apoiar sua equipe em cada etapa da operação.": "Organized information to support your team at every stage of operations.",
  "OPSPECTA · Tecnologia a serviço da saúde": "OPSPECTA · Technology in service of healthcare",
  "Acesso restrito a contas autorizadas": "Access restricted to authorized accounts",
  "Criar conta": "Create account",
  "Crie sua conta autorizada para acessar a plataforma.": "Create your authorized account to access the platform.",
  "Confirmar senha": "Confirm password",
  "A senha deve ter pelo menos 12 caracteres.": "The password must contain at least 12 characters.",
  "Use ao menos 12 caracteres, com maiúscula, minúscula, número e símbolo.": "Use at least 12 characters with uppercase, lowercase, a number, and a symbol.",
  "As senhas não coincidem.": "The passwords do not match.",
  "O cadastro não está liberado para este e-mail.": "Registration is not available for this email address.",
  "Já existe uma conta para este e-mail.": "An account already exists for this email address.",
  "O serviço de autenticação está temporariamente indisponível.": "The authentication service is temporarily unavailable.",
  "Não foi possível criar a conta.": "Unable to create the account.",
  "Não foi possível entrar. Tente novamente.": "Unable to sign in. Try again.",
  "Já tenho conta": "I already have an account",
  "Aguarde...": "Please wait...",
  "Confirme seu e-mail": "Confirm your e-mail",
  "Digite o código que chegou no e-mail informado.": "Enter the code sent to the e-mail address you provided.",
  "Código de confirmação": "Confirmation code",
  "Receber código por e-mail": "Get a code by e-mail",
  "Confirmar e criar conta": "Confirm and create account",
  "Enviar novo código": "Send a new code",
  "Corrigir meus dados": "Edit my details",
  "Enviamos um código de 6 números para o seu e-mail. Ele vale por 10 minutos.": "We sent a 6-digit code to your e-mail. It is valid for 10 minutes.",
  "Código inválido ou vencido. Confira o e-mail ou peça um novo código.": "Invalid or expired code. Check your e-mail or request a new one.",
  "Muitas tentativas. Aguarde um minuto e tente de novo.": "Too many attempts. Wait a minute and try again.",
  "Não foi possível enviar o código por e-mail agora. Tente mais tarde ou escreva para contato@opspecta.com.br.": "The code could not be sent right now. Try later or write to contato@opspecta.com.br.",
  "Email": "Email",
  "Senha": "Password",
  "Credenciais inválidas.": "Invalid credentials.",
  "Não foi possível conectar à plataforma. Verifique sua conexão e tente novamente.": "Unable to connect to the platform. Check your connection and try again.",
  "Entrando...": "Signing in...",
  "Perfil do Usuário": "User Profile",
  "Nome": "Name",
  "Seu nome": "Your name",
  "Email inválido": "Invalid email",
  "Celular para SMS": "Mobile phone for SMS",
  "Celular inválido": "Invalid mobile phone",
  "Celular obrigatório": "Mobile phone required",
  "Informe um número de celular válido para notificações por SMS.": "Enter a valid mobile phone number for SMS notifications.",
  "Cadastre um celular válido no perfil antes de ativar SMS.": "Register a valid mobile phone in the profile before enabling SMS.",
  "Cadastre um celular no perfil para ativar SMS": "Register a mobile phone in the profile to enable SMS",
  "Usado como destino das notificações por SMS quando esse canal estiver ativo.": "Used as the destination for SMS notifications when this channel is active.",
  "SMS ativo": "SMS active",
  "Campos obrigatórios": "Required fields",
  "Nome e email são obrigatórios.": "Name and email are required.",
  "Perfil atualizado": "Profile updated",
  "Suas informações foram salvas.": "Your information has been saved.",
  "Preferências do Sistema": "System Preferences",
  "Tema": "Theme",
  "Claro": "Light",
  "Escuro": "Dark",
  "Sistema": "System",
  "Idioma": "Language",
  "Português (BR)": "Portuguese (BR)",
  "English (US)": "English (US)",
  "Fuso Horário": "Time Zone",
  "Taxa de Atualização (s)": "Refresh Rate (s)",
  "Salvar": "Save",
  "Salvando...": "Saving...",
  "Cancelar": "Cancel",
  "Salvo com sucesso!": "Saved successfully!",
  "Erro ao salvar. Tente novamente.": "Error saving. Try again.",
  "Configurações salvas": "Settings saved",
  "Preferências do sistema atualizadas.": "System preferences updated.",
  "Preferências de Notificação": "Notification Preferences",
  "Receba alertas por email": "Receive alerts by email",
  "Receba alertas por SMS": "Receive alerts by SMS",
  "In-app": "In-app",
  "Notificações dentro do sistema": "In-app system notifications",
  "Push": "Push",
  "Notificações push do navegador": "Browser push notifications",
  "Preferências de notificação salvas": "Notification preferences saved",
  "Sucesso": "Success",
  "Erro": "Error",
  "Aviso": "Warning",
  "Nova": "New",
  "Limpar tudo": "Clear all",
  "Marcar todas como lidas": "Mark all as read",
  "Remover notificação": "Remove notification",
  "Fechar notificação": "Close notification",
  "Nenhuma notificação.": "No notifications.",
  "As notificações aparecerão aqui.": "Notifications will appear here.",
  "Segurança": "Security",
  "Alterar Senha": "Change Password",
  "Senha Atual": "Current Password",
  "Nova Senha": "New Password",
  "Confirmar Nova Senha": "Confirm New Password",
  "Mínimo 12 caracteres": "Minimum 12 characters",
  "Repita a nova senha": "Repeat the new password",
  "Mostrar senhas": "Show passwords",
  "Ocultar senhas": "Hide passwords",
  "Senha alterada": "Password changed",
  "Sua senha foi atualizada com sucesso.": "Your password has been updated successfully.",
  "Dados e Privacidade": "Data and Privacy",
  "Exportar Dados": "Export Data",
  "Baixe todos os seus dados em formato JSON": "Download all your data in JSON format",
  "Exportar": "Export",
  "Exportação concluída": "Export completed",
  "O arquivo JSON foi gerado.": "The JSON file was generated.",
  "Redefinir Preferências": "Reset Preferences",
  "Restaura todas as configurações para o padrão": "Restore all settings to default",
  "Redefinir": "Reset",
  "Preferências redefinidas": "Preferences reset",
  "Todas as configurações foram restauradas.": "All settings have been restored.",
  "Pesquisar máquinas...": "Search machines...",
  "Pesquisar tickets...": "Search tickets...",
  "Pesquisar alertas...": "Search alerts...",
  "Pesquisar histórico...": "Search history...",
  "Limpar pesquisa": "Clear search",
  "Pesquisar usuários...": "Search users...",
  "Pesquisar playbooks por título ou equipamento...": "Search playbooks by title or equipment...",
  "Tipo": "Type",
  "Status": "Status",
  "Prioridade": "Priority",
  "Severidade": "Severity",
  "Todos": "All",
  "Limpar filtros": "Clear filters",
  "Online": "Online",
  "Offline": "Offline",
  "Warning": "Warning",
  "Atenção": "Warning",
  "Monitoramento": "Monitoring",
  "Suporte de Vida": "Life Support",
  "Infusão": "Infusion",
  "Crítico": "Critical",
  "Alto": "High",
  "Médio": "Medium",
  "Baixo": "Low",
  "Aberto": "Open",
  "Em Andamento": "In Progress",
  "Resolvido": "Resolved",
  "Fechado": "Closed",
  "Pendente": "Pending",
  "Reconhecido": "Acknowledged",
  "Reconhecer": "Acknowledge",
  "Nenhum alerta encontrado.": "No alerts found.",
  "Nenhuma máquina encontrada.": "No machines found.",
  "Nenhum ticket encontrado.": "No tickets found.",
  "Nenhum evento encontrado.": "No events found.",
  "Nenhum resultado encontrado.": "No results found.",
  "ID": "ID",
  "Máquina": "Machine",
  "Localização": "Location",
  "Último Check": "Last Check",
  "Relatório": "Report",
  "Não foi possível gerar o relatório. Tente novamente.": "Unable to generate the report. Try again.",
  "Data": "Date",
  "Técnico": "Technician",
  "Agendar Manutenção": "Schedule Maintenance",
  "Agendar": "Schedule",
  "Preventiva": "Preventive",
  "Corretiva": "Corrective",
  "Calibração": "Calibration",
  "Agendada": "Scheduled",
  "Histórico de Auditoria": "Audit History",
  "Alerta": "Alert",
  "Ticket criado": "Ticket created",
  "Alerta reconhecido": "Alert acknowledged",
  "Manutenção agendada": "Maintenance scheduled",
  "Usuário criado": "User created",
  "Ação": "Action",
  "Usuário": "User",
  "Recurso": "Resource",
  "Data/Hora": "Date/Time",
  "Métricas de Performance": "Performance Metrics",
  "Dados demonstrativos: os números e indicadores desta tela são estáticos e não representam telemetria, tickets ou resultados reais.": "Illustrative data: all figures and indicators on this screen are static and do not represent real telemetry, tickets, or outcomes.",
  "Todos os indicadores e valores abaixo são dados demonstrativos estáticos, não resultados medidos da operação.": "All indicators and values below are static illustrative data, not measured operational results.",
  "Variação demonstrativa": "Illustrative variation",
  "Uptime Médio": "Average Uptime",
  "MTBF (horas)": "MTBF (hours)",
  "MTTR (minutos)": "MTTR (minutes)",
  "Alertas (7d)": "Alerts (7d)",
  "Uptime por Equipamento": "Uptime by Equipment",
  "incidente(s)": "incident(s)",
  "Create Ticket": "Create Ticket",
  "Ticket title": "Ticket title",
  "Low": "Low",
  "Medium": "Medium",
  "High": "High",
  "Critical": "Critical",
  "Create": "Create",
  "Analisar": "Analyze",
  "Analisando...": "Analyzing...",
  "Diagnóstico de Falha": "Failure Diagnosis",
  "Analisar ocorrência e sugerir causa raiz": "Analyze an incident and suggest a root cause",
  "Use esta tela após abrir um chamado: informe a ocorrência, acione a análise e siga os próximos passos recomendados.": "Use this screen after opening a ticket: describe the incident, run the analysis, and follow the recommended next steps.",
  "Chamado": "Ticket",
  "Descrição da Ocorrência": "Incident Description",
  "Analisar falha": "Analyze failure",
  "Resultado do diagnóstico": "Diagnosis result",
  "Sugestão de Causa Raiz": "Root Cause Suggestion",
  "Explicação": "Explanation",
  "Próximos Passos": "Next Steps",
  "O diagnóstico aparecerá aqui com causa raiz, explicação e próximos passos.": "The diagnosis will appear here with the root cause, explanation, and next steps.",
  "Não foi possível concluir a análise. Verifique o chamado e tente novamente.": "Unable to complete the analysis. Check the ticket and try again.",
  "Procedimentos": "Procedures",
  "Playbooks de reparo": "Repair Playbooks",
  "Padronize ações de engenharia clínica por equipamento, com passos executáveis e arquivos de apoio.": "Standardize clinical engineering actions by equipment with executable steps and supporting files.",
  "Título do playbook": "Playbook title",
  "Título": "Title",
  "Equipamento associado": "Associated equipment",
  "Passos": "Steps",
  "Passos do procedimento": "Procedure steps",
  "Adicionar": "Add",
  "Arquivos": "Files",
  "sem anexos": "no attachments",
  "Nenhum playbook encontrado.": "No playbooks found.",
  "Não foi possível adicionar o playbook.": "Unable to add the playbook.",
  "Acesso somente para consulta. Contas de gerente ou administrador podem criar playbooks.": "Read-only access. Manager or administrator accounts can create playbooks.",
  "Governança": "Governance",
  "Contratos e SLA": "Contracts and SLA",
  "Acompanhe prazos de resposta, penalidades, vencimentos e cumprimento de SLA por equipamento contratado.": "Track response times, penalties, expiration dates, and SLA compliance for contracted equipment.",
  "Equipamento": "Equipment",
  "Fornecedor": "Vendor",
  "Resposta": "Response",
  "SLA cumprido": "SLA compliance",
  "Vencimento": "Expiration",
  "Sem alerta": "No alert",
  "Nenhum contrato encontrado.": "No contracts found.",
  "Acesso restrito": "Restricted access",
  "Sua conta não possui permissão para acessar este módulo.": "Your account does not have permission to access this module.",
  "Voltar ao dashboard": "Back to dashboard",
  "Carregando permissões...": "Loading permissions...",
  "Novo Usuário": "New User",
  "Lista demonstrativa estática; os usuários exibidos não são contas reais.": "Static demonstration list; the displayed users are not real accounts.",
  "Perfil": "Role",
  "Administrador": "Administrator",
  "Gerente": "Manager",
  "Visitante": "Visitor",
  "Ativo": "Active",
  "Inativo": "Inactive",
  "Nível": "Level",
  "Ações": "Actions",
  "Editar": "Edit",
  "Nenhum usuário encontrado.": "No users found.",
  "Administração de identidades": "Identity administration",
  "Perfis superiores administram somente níveis subordinados. Alterações de acesso revogam sessões existentes.": "Higher roles can only manage subordinate levels. Access changes revoke existing sessions.",
  "Usuários cadastrados": "Registered users",
  "Carregando usuários...": "Loading users...",
  "Sem nome informado": "No name provided",
  "Sua conta": "Your account",
  "Protegido": "Protected",
  "Criar novo usuário": "Create new user",
  "Defina o nível inicial e uma senha temporária segura.": "Set the initial level and a secure temporary password.",
  "Nome completo": "Full name",
  "Telefone": "Phone",
  "Senha temporária": "Temporary password",
  "Mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo.": "At least 12 characters with uppercase, lowercase, number, and symbol.",
  "Criar usuário": "Create user",
  "Editar acesso": "Edit access",
  "Conta ativa": "Active account",
  "Desativar impede novos acessos e encerra sessões existentes.": "Deactivation prevents new access and ends existing sessions.",
  "Salvar acesso": "Save access",
  "Usuário criado com acesso limitado ao perfil selecionado.": "User created with access limited to the selected role.",
  "Acesso atualizado. As sessões anteriores desse usuário foram revogadas.": "Access updated. This user's previous sessions were revoked.",
  "Não foi possível concluir a operação.": "Unable to complete the operation.",
  "Acesso somente para consulta. Contas de usuário ou superiores podem criar e analisar tickets.": "Read-only access. User accounts or higher can create and analyze tickets.",
  "Voltar": "Previous",
  "Avançar": "Next",
  "Redirecionando para login...": "Redirecting to login...",
  "Carregando sessão...": "Loading session...",
  "Plataforma de monitoramento para operações hospitalares": "Monitoring platform for hospital operations",
  "Visibilidade total para": "Total visibility for",
  "Engenharia Clínica e TI Biomédica": "Clinical Engineering and Biomedical IT",
  "Acessar plataforma": "Access platform",
  "Ver painel operacional": "View operational dashboard",
  "Indicadores operacionais": "Operational indicators",
  "Equipamentos monitoráveis": "Monitorable equipment",
  "Observabilidade em tempo real": "Real-time observability",
  "Monitore disponibilidade, alertas e comportamento de equipamentos críticos em um único painel.": "Monitor availability, alerts, and critical equipment behavior in a single dashboard.",
  "Resposta rápida a incidentes": "Fast incident response",
  "Abra e acompanhe tickets com contexto técnico para acelerar análise RCA e reduzir MTTR.": "Open and track tickets with technical context to accelerate RCA analysis and reduce MTTR.",
  "Confiabilidade operacional": "Operational reliability",
  "Padronize verificações e priorize riscos para manter continuidade clínica e segurança do paciente.": "Standardize checks and prioritize risks to maintain clinical continuity and patient safety.",
  "Degustação gratuita": "Free trial",
  "Plano Basic para experimentar sem custo": "Basic plan to try at no cost",
  "Acesse o modo gratuito com limite máximo para conhecer a experiência da OPSPECTA sem compromisso. Ideal para validação inicial com sua equipe.": "Access the free mode with defined limits to experience OPSPECTA with no commitment. Ideal for initial validation with your team.",
  "Testar plano Basic": "Try Basic plan",
  "Menu": "Menu",
  "Planos": "Plans",
  "Abra para visualizar os planos pagos em formato de carrossel.": "Open to view the paid plans in carousel format.",
  "Abrir / Fechar": "Open / Close",
  "Operação clínica completa com diagnóstico inteligente e colaboração de equipe.": "Complete clinical operation with intelligent diagnostics and team collaboration.",
  "RCA avançado": "Advanced RCA",
  "Playbooks operacionais": "Operational playbooks",
  "Relatórios executivos": "Executive reports",
  "Suporte prioritário": "Priority support",
  "Para operações críticas com alta disponibilidade e governança multiunidade.": "For critical operations with high availability and multi-unit governance.",
  "Tudo do Premium": "Everything in Premium",
  "Contratos/SLA avançados": "Advanced contracts/SLA",
  "Prioridade máxima de processamento": "Maximum processing priority",
  "Acompanhamento estratégico": "Strategic guidance",
  "Consultoria": "Consulting",
  "Plano consultivo para transformação operacional com apoio especialista dedicado.": "Consulting plan for operational transformation with dedicated expert support.",
  "Tudo do VIP": "Everything in VIP",
  "Squad consultivo": "Consulting squad",
  "Roadmap de eficiência": "Efficiency roadmap",
  "Implantação assistida": "Assisted implementation",
  "Quero este plano": "I want this plan",
  "Navegação institucional": "Institutional navigation",
  "Missão": "Mission",
  "Visão": "Vision",
  "Valores": "Values",
  "Quem somos": "Who we are",
  "Ajuda / FAQs": "Help / FAQs",
  "Ser a plataforma de referência para operações hospitalares orientadas por dados, tornando cada decisão de disponibilidade, manutenção e risco mais rápida, rastreável e confiável.": "Become the reference platform for data-driven hospital operations, making every availability, maintenance, and risk decision faster, traceable, and reliable.",
  "Cultura operacional": "Operational culture",
  "Segurança do paciente": "Patient safety",
  "Toda priorização parte do impacto clínico e da continuidade assistencial.": "Every prioritization starts with clinical impact and continuity of care.",
  "Alertas, tickets e métricas precisam sustentar decisões consistentes no dia a dia.": "Alerts, tickets, and metrics must support consistent day-to-day decisions.",
  "Clareza para decisão": "Decision clarity",
  "Dados técnicos devem virar contexto simples para gestores, equipes e fornecedores.": "Technical data should become clear context for managers, teams, and suppliers.",
  "Rastreabilidade": "Traceability",
  "Cada ocorrência deve manter histórico, responsável, evidência e evolução visíveis.": "Every occurrence should keep visible history, ownership, evidence, and progress.",
  "Institucional": "Institutional",
  "Suporte": "Support",
  "Buscar nas FAQs...": "Search FAQs...",
  "Como cadastrar um novo equipamento?": "How do I register new equipment?",
  "Acesse o menu Máquinas e clique em 'Novo Equipamento'.": "Open the Machines menu and click 'New Equipment'.",
  "Como visualizar alertas?": "How do I view alerts?",
  "Clique no ícone de sino no cabeçalho para ver todos os alertas.": "Click the bell icon in the header to view all alerts.",
  "Como gerar relatórios?": "How do I generate reports?",
  "Acesse o menu Métricas e selecione o período desejado.": "Open the Metrics menu and select the desired period.",
  "Como abrir um chamado?": "How do I open a ticket?",
  "Vá em Tickets e clique em 'Novo Ticket'.": "Go to Tickets and click 'New Ticket'.",
  "Como configurar notificações?": "How do I configure notifications?",
  "Acesse Configurações > Notificações para personalizar.": "Open Settings > Notifications to customize.",
  "Nenhuma pergunta encontrada.": "No question found.",
  "Análise de OS": "Work order analysis",
  "Envie a exportação de ordens de serviço e veja o que falta nos registros, o que se repete e o que voltou pelo mesmo defeito.": "Upload your work order export to see what is missing from the records, what repeats, and what came back with the same fault.",
  "A planilha não é salva. Ela é lida para montar o resultado e descartada em seguida. Retire nomes e dados de pacientes antes de enviar.": "The spreadsheet is not saved. It is read to build the result and then discarded. Remove patient names and data before uploading.",
  "Planilha de OS (.xlsx ou .csv, até 4 MB)": "Work order spreadsheet (.xlsx or .csv, up to 4 MB)",
  "A tabela precisa das colunas OS e Data. Modelo, série, técnico, defeito, código de erro, serviço e teste melhoram o resultado.": "The table needs the OS (order number) and Data (date) columns. Model, serial number, technician, fault, error code, service, and test improve the result.",
  "Contar como retorno até": "Count as a return within",
  "30 dias": "30 days",
  "60 dias": "60 days",
  "90 dias": "90 days",
  "Analisar planilha": "Analyze spreadsheet",
  "Baixar resultado em Excel": "Download result in Excel",
  "Preparando...": "Preparing...",
  "Resultado": "Result",
  "OS analisadas": "Orders analyzed",
  "OS incompletas": "Incomplete orders",
  "Falhas repetidas": "Repeated failures",
  "Retornos": "Returns",
  "Para avaliar": "To review",
  "OS duplicadas": "Duplicate orders",
  "Resultado automático. Ele não indica a causa da falha e precisa da revisão do responsável técnico.": "Automatic result. It does not state the cause of a failure and must be reviewed by the responsible technical professional.",
  "Colunas que não vieram na planilha": "Columns missing from the spreadsheet",
  "Datas que não puderam ser lidas": "Dates that could not be read",
  "Nenhum item encontrado.": "No items found.",
  "A tela mostra os primeiros 200 itens. O arquivo em Excel traz todos.": "The screen shows the first 200 items. The Excel file has all of them.",
  "Falta algum campo mínimo do registro de assistência técnica (RDC 665/2022, art. 129).": "A minimum field of the technical service record is missing (RDC 665/2022, art. 129).",
  "Mesmo código ou defeito em mais de uma OS do mesmo modelo.": "Same code or fault in more than one order for the same model.",
  "Mesmo equipamento, mesmo código ou defeito, dentro do prazo escolhido.": "Same device, same code or fault, within the chosen period.",
  "O texto traz palavras como choque, fumaça ou paciente. A busca pode deixar passar casos.": "The text contains words such as shock, smoke, or patient. The search can miss cases.",
  "O mesmo número de OS aparece em mais de uma linha.": "The same order number appears on more than one line.",
  "Linha": "Line",
  "Falta": "Missing",
  "Modelo": "Model",
  "Código ou defeito": "Code or fault",
  "Quantidade": "Quantity",
  "Equipamentos": "Devices",
  "Série": "Serial number",
  "Primeira OS": "First order",
  "OS do retorno": "Return order",
  "Dias": "Days",
  "Palavras": "Words",
  "Linhas": "Lines",
  "Sua sessão expirou. Entre de novo.": "Your session has expired. Sign in again.",
  "Muitas análises seguidas. Aguarde um minuto e tente de novo.": "Too many analyses in a row. Wait a minute and try again.",
  "Não foi possível analisar a planilha. Tente de novo.": "Unable to analyze the spreadsheet. Try again.",
  "O arquivo passa de 4 MB.": "The file is larger than 4 MB.",
  "O arquivo está vazio.": "The file is empty.",
  "Envie um arquivo .xlsx ou .csv.": "Upload an .xlsx or .csv file.",
  "A planilha está danificada ou protegida por senha.": "The spreadsheet is damaged or password protected.",
  "A planilha não tem nenhuma OS preenchida.": "The spreadsheet has no completed orders.",
  "Ticket urgente em aberto desde": "Urgent ticket open since",
  "Equipamento parado": "Equipment out of service",
  "Equipamento em atenção": "Equipment needs attention",
  "Manutenção atrasada, prevista para": "Maintenance overdue, scheduled for",
  "Manutenção nos próximos 7 dias, em": "Maintenance in the next 7 days, on",
  "Contrato vencido em": "Contract expired on",
  "Contrato vence em": "Contract expires on",
  "SLA cumprido abaixo de 95%": "SLA compliance below 95%",
  "Ticket": "Ticket",
  "Contrato": "Contract",
  "Cada alerta some quando a causa é resolvida no registro de origem.": "Each alert disappears when its cause is resolved in the original record.",
  "Nada pede atenção agora.": "Nothing needs attention right now.",
  "Abrir": "Open item",
  "Concluída": "Completed",
  "Cancelada": "Cancelled",
  "Não foi possível salvar. Tente de novo.": "Unable to save. Try again.",
  "Para agendar, primeiro cadastre o equipamento.": "Register the equipment before scheduling.",
  "Ir para Máquinas": "Go to Machines",
  "Data prevista": "Planned date",
  "Nenhuma manutenção registrada.": "No maintenance recorded.",
  "Não informado": "Not informed",
  "Escolha": "Choose",
  "Técnico (opcional)": "Technician (optional)",
  "Ticket alterado": "Ticket changed",
  "Status do ticket alterado": "Ticket status changed",
  "Ticket excluído": "Ticket deleted",
  "Causa confirmada por responsável": "Cause confirmed by reviewer",
  "Equipamento cadastrado": "Equipment registered",
  "Equipamento alterado": "Equipment changed",
  "Equipamento excluído": "Equipment deleted",
  "Status da manutenção alterado": "Maintenance status changed",
  "Playbook criado": "Playbook created",
  "Playbook alterado": "Playbook changed",
  "Playbook excluído": "Playbook deleted",
  "Contrato cadastrado": "Contract registered",
  "Contrato alterado": "Contract changed",
  "Contrato excluído": "Contract deleted",
  "Acesso de usuário alterado": "User access changed",
  "Cliente cadastrado": "Client registered",
  "Em uso": "In use",
  "Parado": "Out of service",
  "de": "from",
  "para": "to",
  "Registro": "Record",
  "Data e hora": "Date and time",
  "Nenhum evento registrado.": "No events recorded.",
  "Calculadas somente com os registros da plataforma.": "Calculated only from the platform's records.",
  "Período": "Period",
  "Últimos 30 dias": "Last 30 days",
  "Últimos 90 dias": "Last 90 days",
  "Últimos 12 meses": "Last 12 months",
  "Os números de tickets consideram somente os que você abriu.": "Ticket figures include only the ones you opened.",
  "Tickets abertos no período": "Tickets opened in the period",
  "Tickets resolvidos no período": "Tickets resolved in the period",
  "Tempo médio até resolver (horas)": "Average time to resolve (hours)",
  "Sem dados": "No data",
  "Manutenções nos próximos 30 dias": "Maintenance in the next 30 days",
  "Tickets por equipamento": "Tickets by equipment",
  "Nenhum ticket ligado a um equipamento neste período.": "No tickets linked to equipment in this period.",
  "no período": "in the period",
  "em aberto": "open now",
  "Disponibilidade e tempo entre falhas não aparecem aqui porque a plataforma não recebe dados automáticos dos equipamentos.": "Availability and time between failures are not shown because the platform does not receive automatic data from the equipment.",
  "Sem data": "No date",
  "Vencido": "Expired",
  "Contrato vencido": "Contract expired",
  "Vence em breve": "Expires soon",
  "Não foi possível salvar. Confira os campos e tente de novo.": "Unable to save. Check the fields and try again.",
  "Prazos de resposta, cumprimento e vencimento informados pela sua equipe.": "Response times, compliance, and expiry dates entered by your team.",
  "Cadastrar contrato": "Register contract",
  "Prazo de resposta (horas)": "Response time (hours)",
  "SLA cumprido (%)": "SLA compliance (%)",
  "Vencimento (opcional)": "Expiry date (optional)",
  "Não foi possível mudar o status. Tente de novo.": "Unable to change the status. Try again.",
  "Abrir ticket": "Open a ticket",
  "O que aconteceu": "What happened",
  "Equipamento (opcional)": "Equipment (optional)",
  "Nenhum": "None",
  "Detalhes (opcional)": "Details (optional)",
  "Criar ticket": "Create ticket",
  "Baixa": "Low",
  "Média": "Medium",
  "Alta": "High",
  "Crítica": "Critical",
  "Já existe um equipamento com esse código.": "Equipment with this code already exists.",
  "Este equipamento tem tickets ou manutenções e não pode ser excluído.": "This equipment has tickets or maintenance records and cannot be deleted.",
  "Não foi possível excluir. Tente de novo.": "Unable to delete. Try again.",
  "Cadastrar equipamento": "Register equipment",
  "Código": "Code",
  "Atualizado em": "Updated on",
  "Editar equipamento": "Edit equipment",
  "Modelo (opcional)": "Model (optional)",
  "Criticidade": "Criticality",
  "Confirmar exclusão": "Confirm deletion",
  "Excluir": "Delete",
  "Cliente cadastrado. Agora ligue os usuários a ele.": "Client registered. Now link its users.",
  "Já existe um cliente com esse nome.": "A client with this name already exists.",
  "Novo cliente": "New client",
  "Cadastrar cliente": "Register client",
  "Cliente": "Client",
  "Sem cliente": "No client",
  "Fechar": "Close",
  "Código, nome, local e criticidade de cada equipamento.": "Code, name, location, and criticality of each device.",
  "Agende as manutenções": "Schedule maintenance",
  "Preventivas, corretivas e calibrações por equipamento.": "Preventive, corrective, and calibration work by equipment.",
  "Abra chamados e mude o status até a solução.": "Open tickets and update their status until resolved.",
  "Veja o que pede atenção": "See what needs attention",
  "Chamados urgentes, equipamentos parados e prazos vencidos.": "Urgent tickets, equipment out of service, and missed dates.",
  "Analise sua planilha de OS": "Analyze your service order spreadsheet",
  "Ordens incompletas, falhas repetidas e retornos.": "Incomplete orders, repeated failures, and returns.",
  "Todos os números desta tela vêm dos registros feitos na plataforma.": "Every figure on this page comes from records made on the platform.",
  "Equipamentos cadastrados": "Registered equipment",
  "Total do cadastro": "Total registered",
  "Equipamentos que pedem atenção": "Equipment needing attention",
  "Em atenção ou parados": "Needs attention or out of service",
  "Manutenções atrasadas": "Overdue maintenance",
  "Data prevista já passou": "Planned date has passed",
  "Escolha um cliente": "Choose a client",
  "Demonstração com dados fictícios. Nada aqui representa um cliente real.": "Demo with fictional data. Nothing here represents a real client.",
  "Sua conta ainda não está ligada a um cliente": "Your account is not linked to a client yet",
  "A equipe da OPSPECTA precisa ligar sua conta à sua empresa antes de mostrar os dados. Escreva para contato@opspecta.com.br.": "The OPSPECTA team needs to link your account to your company before showing the data. Write to contato@opspecta.com.br.",
  "Carregando...": "Loading...",
  "Não foi possível carregar os dados.": "Unable to load the data.",
  "Tentar de novo": "Try again",
  "Mostrar o que foi digitado": "Show what was typed",
  "Ocultar o que foi digitado": "Hide what was typed",
};

const EN_TO_PT = Object.fromEntries(
  Object.entries(PT_TO_EN).map(([pt, en]) => [en, pt]),
);

const originalText = new WeakMap<Text, { source: string; translated: string }>();
const originalAttributes = new WeakMap<
  Element,
  Map<string, { source: string; translated: string }>
>();

export function getLanguagePreference(): Language {
  try {
    const raw = localStorage.getItem(SYSTEM_STORAGE_KEY);
    const language = raw ? JSON.parse(raw).language : "pt-BR";
    return language === "en-US" ? "en-US" : "pt-BR";
  } catch {
    return "pt-BR";
  }
}

function translateValue(value: string, language: Language): string {
  const trimmed = value.trim();
  if (!trimmed) return value;

  const dictionary = language === "en-US" ? PT_TO_EN : EN_TO_PT;
  const normalized = trimmed.replace(/\s+/g, " ");
  const translated = dictionary[trimmed] ?? dictionary[normalized];
  if (translated) return value.replace(trimmed, translated);

  const dynamicTranslation = language === "en-US"
    ? trimmed
        .replace(/^Página (\d+) de (\d+)$/, "Page $1 of $2")
        .replace(/^(\d+) dias$/, "$1 days")
        .replace(/^Gerar relatório de (.+)$/, "Generate report for $1")
        .replace(/^Editar (.+)$/, "Edit $1")
        .replace(/^(.+) vs semana anterior$/, "$1 vs previous week")
    : trimmed
        .replace(/^Page (\d+) of (\d+)$/, "Página $1 de $2")
        .replace(/^(\d+) days$/, "$1 dias")
        .replace(/^Generate report for (.+)$/, "Gerar relatório de $1")
        .replace(/^Edit (.+)$/, "Editar $1")
        .replace(/^(.+) vs previous week$/, "$1 vs semana anterior");

  return dynamicTranslation === trimmed
    ? value
    : value.replace(trimmed, dynamicTranslation);
}

function translateTextNode(node: Text, language: Language) {
  const parent = node.parentElement;
  if (!parent || ["SCRIPT", "STYLE", "TEXTAREA"].includes(parent.tagName)) return;
  if (parent.closest("[data-no-translate]")) return;
  const current = node.nodeValue ?? "";
  const previous = originalText.get(node);
  const source = previous && current === previous.translated
    ? previous.source
    : current;
  const next = translateValue(source, language);
  originalText.set(node, { source, translated: next });
  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateElementAttributes(element: Element, language: Language) {
  if (element.closest("[data-no-translate]")) return;

  const attributes = ["placeholder", "aria-label", "title"];
  let stored = originalAttributes.get(element);
  if (!stored) {
    stored = new Map();
    originalAttributes.set(element, stored);
  }

  for (const attr of attributes) {
    const current = element.getAttribute(attr);
    if (!current) continue;
    const previous = stored.get(attr);
    const source = previous && current === previous.translated
      ? previous.source
      : current;
    const next = translateValue(source, language);
    stored.set(attr, { source, translated: next });
    if (current !== next) element.setAttribute(attr, next);
  }
}

function applyLanguage(language: Language) {
  document.documentElement.lang = language;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    translateTextNode(node as Text, language);
    node = walker.nextNode();
  }

  document.body.querySelectorAll("*").forEach((element) => {
    translateElementAttributes(element, language);
  });
}

export function notifyLanguageChanged() {
  window.dispatchEvent(new Event(LANGUAGE_CHANGE_EVENT));
}

export function setLanguagePreference(language: Language) {
  try {
    const raw = localStorage.getItem(SYSTEM_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const preferences = parsed && typeof parsed === "object" ? parsed : {};
    localStorage.setItem(
      SYSTEM_STORAGE_KEY,
      JSON.stringify({ ...preferences, language }),
    );
  } catch {
    // The active page still changes language when storage is unavailable.
  }

  notifyLanguageChanged();
}

export function useLanguagePreference(): Language {
  const [language, setLanguage] = useState<Language>("pt-BR");

  useEffect(() => {
    const syncLanguage = () => setLanguage(getLanguagePreference());
    syncLanguage();
    window.addEventListener(LANGUAGE_CHANGE_EVENT, syncLanguage);
    window.addEventListener("storage", syncLanguage);
    return () => {
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, syncLanguage);
      window.removeEventListener("storage", syncLanguage);
    };
  }, []);

  return language;
}

export default function LanguageRuntime() {
  useEffect(() => {
    const run = () => applyLanguage(getLanguagePreference());
    run();

    const observer = new MutationObserver(() => {
      window.requestAnimationFrame(run);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title"],
    });

    window.addEventListener(LANGUAGE_CHANGE_EVENT, run);
    window.addEventListener("storage", run);

    return () => {
      observer.disconnect();
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, run);
      window.removeEventListener("storage", run);
    };
  }, []);

  return null;
}
