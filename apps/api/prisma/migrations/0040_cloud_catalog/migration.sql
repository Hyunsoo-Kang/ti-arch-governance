-- 051 클라우드 분류·카탈로그(데이터). prisma/taxonomy.ts·technologies.ts의 051 추가분과 같다(시드와 같은 규칙).
-- 멱등: 이미 있는 소분류·기술(이름이나 별칭이 겹치는 것)은 건너뛴다. 클라우드 대분류가 없으면 아무것도 넣지 않는다.

-- 클라우드 소분류
INSERT INTO "taxonomy_term" ("id", "scheme", "code", "label", "sort_order", "parent_id", "spec_template", "updated_at")
SELECT gen_random_uuid(), 'tech_category'::"TaxonomyScheme", v.code, v.label, v.sort_order, p."id", v.spec::jsonb, CURRENT_TIMESTAMP
FROM (VALUES
  ('cloud-paas', '애플리케이션 플랫폼(PaaS)', 5, '[{"key":"runtime","label":"런타임","type":"text"},{"key":"autoscale","label":"자동 확장","type":"boolean"},{"key":"instances","label":"최소 인스턴스","type":"number","bound":"min"}]'),
  ('cloud-storage', '스토리지', 6, '[{"key":"kind","label":"유형","type":"select","options":["객체","블록","파일"]},{"key":"encrypted","label":"저장 암호화","type":"boolean"},{"key":"versioning","label":"버전 관리","type":"boolean"}]'),
  ('cloud-network', '네트워크·CDN', 7, '[{"key":"private_link","label":"사설 연결","type":"boolean"},{"key":"waf","label":"WAF 연동","type":"boolean"},{"key":"dns","label":"DNS 영역","type":"text"}]'),
  ('cloud-messaging', '메시징·이벤트', 8, '[{"key":"ordered","label":"순서 보장","type":"boolean"},{"key":"retention_days","label":"보존 기간","type":"number","bound":"min","unit":"일"}]'),
  ('cloud-ops', '모니터링·운영', 9, '[{"key":"log_retention_days","label":"로그 보존","type":"number","bound":"min","unit":"일"},{"key":"audit","label":"감사 로그","type":"boolean"}]'),
  ('cloud-ai', 'AI 서비스', 10, '[{"key":"models","label":"허용 모델","type":"text"},{"key":"private_endpoint","label":"사설 엔드포인트","type":"boolean"},{"key":"no_training","label":"학습 미사용","type":"boolean"}]'),
  ('cloud-security', '보안·키 관리', 11, '[{"key":"cmk","label":"고객 관리 키","type":"boolean"},{"key":"mfa","label":"MFA 필수","type":"boolean"}]')
) AS v(code, label, sort_order, spec)
JOIN "taxonomy_term" p ON p."scheme" = 'tech_category' AND p."code" = 'cloud' AND p."parent_id" IS NULL
ON CONFLICT ("scheme", "code") DO NOTHING;

-- 기술 93개(시스템 사용자 0000…가 등록)
INSERT INTO "technology" ("id", "name", "normalized_name", "aliases", "normalized_aliases", "default_category_id", "created_by", "updated_at")
SELECT gen_random_uuid(), v.name, v.normalized_name, v.aliases, v.normalized_aliases, c."id", '00000000-0000-0000-0000-000000000000', CURRENT_TIMESTAMP
FROM (VALUES
  ('Heroku', 'heroku', ARRAY[]::text[], ARRAY[]::text[], 'cloud-platform'),
  ('Alibaba Cloud', 'alibabacloud', ARRAY['Aliyun']::text[], ARRAY['aliyun']::text[], 'cloud-platform'),
  ('Samsung Cloud Platform', 'samsungcloudplatform', ARRAY['SCP']::text[], ARRAY['scp']::text[], 'cloud-platform'),
  ('NHN Cloud', 'nhncloud', ARRAY['TOAST']::text[], ARRAY['toast']::text[], 'cloud-platform'),
  ('KT Cloud', 'ktcloud', ARRAY[]::text[], ARRAY[]::text[], 'cloud-platform'),
  ('Oracle Cloud Infrastructure', 'oraclecloudinfrastructure', ARRAY['OCI']::text[], ARRAY['oci']::text[], 'cloud-platform'),
  ('AWS Elastic Beanstalk', 'awselasticbeanstalk', ARRAY['Elastic Beanstalk']::text[], ARRAY['elasticbeanstalk']::text[], 'cloud-paas'),
  ('AWS App Runner', 'awsapprunner', ARRAY['App Runner']::text[], ARRAY['apprunner']::text[], 'cloud-paas'),
  ('AWS Fargate', 'awsfargate', ARRAY['Fargate']::text[], ARRAY['fargate']::text[], 'cloud-compute'),
  ('Amazon EBS', 'amazonebs', ARRAY['EBS']::text[], ARRAY['ebs']::text[], 'cloud-storage'),
  ('Amazon EFS', 'amazonefs', ARRAY['EFS']::text[], ARRAY['efs']::text[], 'cloud-storage'),
  ('Amazon DynamoDB', 'amazondynamodb', ARRAY['DynamoDB']::text[], ARRAY['dynamodb']::text[], 'cloud-managed-db'),
  ('Amazon ElastiCache', 'amazonelasticache', ARRAY['ElastiCache']::text[], ARRAY['elasticache']::text[], 'cloud-managed-db'),
  ('Amazon DocumentDB', 'amazondocumentdb', ARRAY['DocumentDB']::text[], ARRAY['documentdb']::text[], 'cloud-managed-db'),
  ('Amazon Redshift', 'amazonredshift', ARRAY['Redshift']::text[], ARRAY['redshift']::text[], 'data-analytics'),
  ('AWS Step Functions', 'awsstepfunctions', ARRAY['Step Functions']::text[], ARRAY['stepfunctions']::text[], 'cloud-serverless'),
  ('Amazon VPC', 'amazonvpc', ARRAY['AWS VPC']::text[], ARRAY['awsvpc']::text[], 'cloud-network'),
  ('Amazon CloudFront', 'amazoncloudfront', ARRAY['CloudFront']::text[], ARRAY['cloudfront']::text[], 'cloud-network'),
  ('Elastic Load Balancing', 'elasticloadbalancing', ARRAY['AWS ELB', 'AWS ALB']::text[], ARRAY['awselb', 'awsalb']::text[], 'cloud-network'),
  ('Amazon Route 53', 'amazonroute53', ARRAY['Route 53']::text[], ARRAY['route53']::text[], 'cloud-network'),
  ('AWS Direct Connect', 'awsdirectconnect', ARRAY['Direct Connect']::text[], ARRAY['directconnect']::text[], 'cloud-network'),
  ('Amazon SNS', 'amazonsns', ARRAY['SNS']::text[], ARRAY['sns']::text[], 'cloud-messaging'),
  ('Amazon EventBridge', 'amazoneventbridge', ARRAY['EventBridge']::text[], ARRAY['eventbridge']::text[], 'cloud-messaging'),
  ('Amazon Kinesis', 'amazonkinesis', ARRAY['Kinesis']::text[], ARRAY['kinesis']::text[], 'cloud-messaging'),
  ('Amazon MSK', 'amazonmsk', ARRAY['MSK']::text[], ARRAY['msk']::text[], 'cloud-messaging'),
  ('Amazon CloudWatch', 'amazoncloudwatch', ARRAY['CloudWatch']::text[], ARRAY['cloudwatch']::text[], 'cloud-ops'),
  ('AWS CloudTrail', 'awscloudtrail', ARRAY['CloudTrail']::text[], ARRAY['cloudtrail']::text[], 'cloud-ops'),
  ('Amazon Bedrock', 'amazonbedrock', ARRAY['Bedrock']::text[], ARRAY['bedrock']::text[], 'cloud-ai'),
  ('Amazon SageMaker', 'amazonsagemaker', ARRAY['SageMaker']::text[], ARRAY['sagemaker']::text[], 'cloud-ai'),
  ('AWS IAM', 'awsiam', ARRAY[]::text[], ARRAY[]::text[], 'cloud-security'),
  ('AWS WAF', 'awswaf', ARRAY[]::text[], ARRAY[]::text[], 'cloud-security'),
  ('AWS Secrets Manager', 'awssecretsmanager', ARRAY['Secrets Manager']::text[], ARRAY['secretsmanager']::text[], 'cloud-security'),
  ('Amazon ECS', 'amazonecs', ARRAY['ECS']::text[], ARRAY['ecs']::text[], 'container-orchestration'),
  ('Azure App Service', 'azureappservice', ARRAY['App Service']::text[], ARRAY['appservice']::text[], 'cloud-paas'),
  ('Azure Container Apps', 'azurecontainerapps', ARRAY[]::text[], ARRAY[]::text[], 'cloud-paas'),
  ('Azure Blob Storage', 'azureblobstorage', ARRAY['Azure Blob']::text[], ARRAY['azureblob']::text[], 'cloud-storage'),
  ('Azure Files', 'azurefiles', ARRAY[]::text[], ARRAY[]::text[], 'cloud-storage'),
  ('Azure Managed Disks', 'azuremanageddisks', ARRAY[]::text[], ARRAY[]::text[], 'cloud-storage'),
  ('Azure Database for PostgreSQL', 'azuredatabaseforpostgresql', ARRAY[]::text[], ARRAY[]::text[], 'cloud-managed-db'),
  ('Azure Cosmos DB', 'azurecosmosdb', ARRAY['Cosmos DB']::text[], ARRAY['cosmosdb']::text[], 'cloud-managed-db'),
  ('Azure Cache for Redis', 'azurecacheforredis', ARRAY[]::text[], ARRAY[]::text[], 'cloud-managed-db'),
  ('Azure Synapse Analytics', 'azuresynapseanalytics', ARRAY['Synapse']::text[], ARRAY['synapse']::text[], 'data-analytics'),
  ('Azure Virtual Network', 'azurevirtualnetwork', ARRAY['Azure VNet']::text[], ARRAY['azurevnet']::text[], 'cloud-network'),
  ('Azure Front Door', 'azurefrontdoor', ARRAY[]::text[], ARRAY[]::text[], 'cloud-network'),
  ('Azure Application Gateway', 'azureapplicationgateway', ARRAY[]::text[], ARRAY[]::text[], 'cloud-network'),
  ('Azure ExpressRoute', 'azureexpressroute', ARRAY['ExpressRoute']::text[], ARRAY['expressroute']::text[], 'cloud-network'),
  ('Azure Service Bus', 'azureservicebus', ARRAY['Service Bus']::text[], ARRAY['servicebus']::text[], 'cloud-messaging'),
  ('Azure Event Hubs', 'azureeventhubs', ARRAY['Event Hubs']::text[], ARRAY['eventhubs']::text[], 'cloud-messaging'),
  ('Azure Event Grid', 'azureeventgrid', ARRAY['Event Grid']::text[], ARRAY['eventgrid']::text[], 'cloud-messaging'),
  ('Azure Monitor', 'azuremonitor', ARRAY[]::text[], ARRAY[]::text[], 'cloud-ops'),
  ('Azure OpenAI Service', 'azureopenaiservice', ARRAY['Azure OpenAI']::text[], ARRAY['azureopenai']::text[], 'cloud-ai'),
  ('Azure Machine Learning', 'azuremachinelearning', ARRAY['Azure ML']::text[], ARRAY['azureml']::text[], 'cloud-ai'),
  ('Microsoft Entra ID', 'microsoftentraid', ARRAY['Azure AD', 'Azure Active Directory']::text[], ARRAY['azuread', 'azureactivedirectory']::text[], 'cloud-security'),
  ('Azure Key Vault', 'azurekeyvault', ARRAY['Key Vault']::text[], ARRAY['keyvault']::text[], 'cloud-security'),
  ('Azure Bicep', 'azurebicep', ARRAY['Bicep', 'ARM Template']::text[], ARRAY['bicep', 'armtemplate']::text[], 'cloud-iac'),
  ('Google Compute Engine', 'googlecomputeengine', ARRAY['GCE', 'Compute Engine']::text[], ARRAY['gce', 'computeengine']::text[], 'cloud-compute'),
  ('Google App Engine', 'googleappengine', ARRAY['App Engine']::text[], ARRAY['appengine']::text[], 'cloud-paas'),
  ('Google Cloud Run', 'googlecloudrun', ARRAY['Cloud Run']::text[], ARRAY['cloudrun']::text[], 'cloud-paas'),
  ('Google Cloud Storage', 'googlecloudstorage', ARRAY['GCS']::text[], ARRAY['gcs']::text[], 'cloud-storage'),
  ('Google Filestore', 'googlefilestore', ARRAY['Filestore']::text[], ARRAY['filestore']::text[], 'cloud-storage'),
  ('Google Cloud SQL', 'googlecloudsql', ARRAY['Cloud SQL']::text[], ARRAY['cloudsql']::text[], 'cloud-managed-db'),
  ('Google Cloud Spanner', 'googlecloudspanner', ARRAY['Spanner']::text[], ARRAY['spanner']::text[], 'cloud-managed-db'),
  ('Google Firestore', 'googlefirestore', ARRAY['Firestore']::text[], ARRAY['firestore']::text[], 'cloud-managed-db'),
  ('Google Memorystore', 'googlememorystore', ARRAY['Memorystore']::text[], ARRAY['memorystore']::text[], 'cloud-managed-db'),
  ('Google BigQuery', 'googlebigquery', ARRAY['BigQuery']::text[], ARRAY['bigquery']::text[], 'data-analytics'),
  ('Google Cloud Functions', 'googlecloudfunctions', ARRAY['GCF']::text[], ARRAY['gcf']::text[], 'cloud-serverless'),
  ('Google Cloud Load Balancing', 'googlecloudloadbalancing', ARRAY['GCLB']::text[], ARRAY['gclb']::text[], 'cloud-network'),
  ('Google Cloud CDN', 'googlecloudcdn', ARRAY[]::text[], ARRAY[]::text[], 'cloud-network'),
  ('Google Cloud Pub/Sub', 'googlecloudpub/sub', ARRAY['Pub/Sub']::text[], ARRAY['pub/sub']::text[], 'cloud-messaging'),
  ('Google Cloud Monitoring', 'googlecloudmonitoring', ARRAY['Stackdriver']::text[], ARRAY['stackdriver']::text[], 'cloud-ops'),
  ('Google Vertex AI', 'googlevertexai', ARRAY['Vertex AI']::text[], ARRAY['vertexai']::text[], 'cloud-ai'),
  ('Google Cloud KMS', 'googlecloudkms', ARRAY[]::text[], ARRAY[]::text[], 'cloud-security'),
  ('Google Kubernetes Engine', 'googlekubernetesengine', ARRAY['GKE']::text[], ARRAY['gke']::text[], 'container-orchestration'),
  ('NCP Server', 'ncpserver', ARRAY['Ncloud Server']::text[], ARRAY['ncloudserver']::text[], 'cloud-compute'),
  ('NCP Object Storage', 'ncpobjectstorage', ARRAY['Ncloud Object Storage']::text[], ARRAY['ncloudobjectstorage']::text[], 'cloud-storage'),
  ('NCP Cloud DB for MySQL', 'ncpclouddbformysql', ARRAY[]::text[], ARRAY[]::text[], 'cloud-managed-db'),
  ('NCP Cloud Functions', 'ncpcloudfunctions', ARRAY[]::text[], ARRAY[]::text[], 'cloud-serverless'),
  ('NCP Load Balancer', 'ncploadbalancer', ARRAY[]::text[], ARRAY[]::text[], 'cloud-network'),
  ('NCP Cloud Insight', 'ncpcloudinsight', ARRAY['Cloud Insight']::text[], ARRAY['cloudinsight']::text[], 'cloud-ops'),
  ('CLOVA Studio', 'clovastudio', ARRAY['HyperCLOVA X']::text[], ARRAY['hyperclovax']::text[], 'cloud-ai'),
  ('Ncloud Kubernetes Service', 'ncloudkubernetesservice', ARRAY['NCP NKS']::text[], ARRAY['ncpnks']::text[], 'container-orchestration'),
  ('SCP Virtual Server', 'scpvirtualserver', ARRAY[]::text[], ARRAY[]::text[], 'cloud-compute'),
  ('SCP Object Storage', 'scpobjectstorage', ARRAY[]::text[], ARRAY[]::text[], 'cloud-storage'),
  ('SCP Database Service', 'scpdatabaseservice', ARRAY['SCP DBaaS']::text[], ARRAY['scpdbaas']::text[], 'cloud-managed-db'),
  ('SCP Load Balancer', 'scploadbalancer', ARRAY[]::text[], ARRAY[]::text[], 'cloud-network'),
  ('SCP Kubernetes Engine', 'scpkubernetesengine', ARRAY['SKE']::text[], ARRAY['ske']::text[], 'container-orchestration'),
  ('Heroku Postgres', 'herokupostgres', ARRAY[]::text[], ARRAY[]::text[], 'cloud-managed-db'),
  ('Alibaba Cloud ECS', 'alibabacloudecs', ARRAY['Aliyun ECS']::text[], ARRAY['aliyunecs']::text[], 'cloud-compute'),
  ('Alibaba Cloud OSS', 'alibabacloudoss', ARRAY['Aliyun OSS']::text[], ARRAY['aliyunoss']::text[], 'cloud-storage'),
  ('ApsaraDB RDS', 'apsaradbrds', ARRAY[]::text[], ARRAY[]::text[], 'cloud-managed-db'),
  ('Alibaba Cloud ACK', 'alibabacloudack', ARRAY['Alibaba ACK']::text[], ARRAY['alibabaack']::text[], 'container-orchestration'),
  ('NHN Kubernetes Service', 'nhnkubernetesservice', ARRAY['NHN NKS']::text[], ARRAY['nhnnks']::text[], 'container-orchestration'),
  ('Oracle Autonomous Database', 'oracleautonomousdatabase', ARRAY['ADB']::text[], ARRAY['adb']::text[], 'cloud-managed-db')
) AS v(name, normalized_name, aliases, normalized_aliases, category)
JOIN "taxonomy_term" c ON c."scheme" = 'tech_category' AND c."code" = v.category AND c."parent_id" IS NOT NULL
WHERE NOT EXISTS (
  SELECT 1 FROM "technology" t
  WHERE t."normalized_name" = v.normalized_name
     OR t."normalized_aliases" && (ARRAY[v.normalized_name] || v.normalized_aliases)
)
ON CONFLICT ("normalized_name") DO NOTHING;
