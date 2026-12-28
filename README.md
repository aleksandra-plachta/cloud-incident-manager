# Cloud Incident Manager

A three-tier web app for reporting and tracking infrastructure incidents. It runs on a self-managed Kubernetes cluster on AWS EC2, and the infrastructure is created with Terraform.

University project for the Cloud Services & Architectures module at the University of the West of Scotland.

![Incident dashboard running on AWS](docs/dashboard.png)

## What it uses

- **Infrastructure:** AWS (VPC, EC2, EBS), Terraform
- **Cluster:** Kubernetes set up with kubeadm, containerd, Calico
- **Application:** Nginx, Flask with Gunicorn, PostgreSQL 16
- **Images:** two custom images on Docker Hub

## Architecture

```mermaid
flowchart LR
    User[Browser] -->|NodePort 31020| FE[Frontend: Nginx, 2 replicas]
    FE -->|/api on port 5000| BE[Backend: Flask, 2 replicas]
    BE -->|port 5432| DB[(PostgreSQL, 1 replica)]
    DB --> PVC[PVC] --> PV[PV] --> EBS[4 GiB encrypted EBS volume]
```

Terraform creates a VPC, a public subnet, a security group, three `t2.medium` instances (one control plane and two workers) and the EBS volume. Only the frontend is reachable from outside the cluster.

![Three cluster nodes in Ready state](docs/cluster-nodes.png)

## How the Kubernetes files work together

| File | Purpose |
| --- | --- |
| `namespace.yaml` | Keeps the project separate and enforces the `baseline` Pod Security level, so privileged pods are rejected |
| `configmap.yaml` | Non-sensitive database settings: host, port, name and user |
| `secret.example.yaml` | Template for the database password. The real file is never committed |
| `*-deployment.yaml` | Desired state for each tier: image, replicas, resource limits and health checks |
| `*-service.yaml` | Stable addresses for pods. Each Service finds its pods by the `app` label |
| `database-init-job.yaml` | Runs once to create the `incidents` table |
| `postgres-pvc.yaml` | Requests storage, so data survives when the database pod is replaced |
| `postgres-pv.yaml`, `storageclass.yaml` | AWS only: connect the claim to the mounted EBS volume |

`kubernetes/` is for a local Minikube cluster and `kubernetes-aws/` is for AWS. The difference is storage and the node that PostgreSQL is pinned to.

The backend has two separate health checks. **Readiness** tests the database connection, so a pod that cannot reach the database gets no traffic. **Liveness** only tests the process, so a database outage does not restart healthy backend pods.

## Run it on Minikube

Copy `kubernetes/secret.example.yaml` to `kubernetes/secret.yaml` and set a password. Then run:

```bash
minikube start

# Namespace first, then the settings that the pods read
kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/configmap.yaml -f kubernetes/secret.yaml

# Database, then the table
kubectl apply -f kubernetes/postgres-pvc.yaml -f kubernetes/postgres-deployment.yaml -f kubernetes/postgres-service.yaml
kubectl rollout status deployment/postgres -n cloud-incident-manager
kubectl apply -f kubernetes/database-init-job.yaml

# Application
kubectl apply -f kubernetes/backend-deployment.yaml -f kubernetes/backend-service.yaml
kubectl apply -f kubernetes/frontend-deployment.yaml -f kubernetes/frontend-service.yaml

minikube service incident-frontend -n cloud-incident-manager
```

## Run it on AWS

These resources cost money while they are running.

1. Copy `terraform/terraform.tfvars.example` to `terraform/terraform.tfvars` and fill in your IP address and key pair name.
2. In `terraform/`, run `terraform init`, `terraform plan` and `terraform apply`. The outputs show the addresses and node names.
3. Wait for the setup scripts to finish (`/var/log/node-setup.log` on each server). On the control plane, run `sudo kubeadm token create --print-join-command`, then run the printed command with `sudo` on both workers.
4. On worker 1, format the EBS volume (first use only), mount it at `/mnt/incident-data` and create the `postgres` folder in it.
5. In `postgres-pv.yaml` and `postgres-deployment.yaml`, replace `ip-10-0-1-71` with the node name of worker 1.
6. Apply the files in the same order as above, using `kubernetes-aws/`. Create the Secret from `kubernetes/secret.example.yaml`, and apply `storageclass.yaml` and `postgres-pv.yaml` before the claim.
7. Open one of the addresses from the `application_urls` output.
8. When finished, run `terraform destroy`.

The Terraform code was rewritten after the course. The deployment in the screenshots used an earlier version based on module starter files.

![Pods and services running on both workers](docs/pods-and-services.png)

## Self-healing and scaling

**Self-healing:** the Deployment keeps two backend pods running. When one is deleted, the ReplicaSet creates a replacement automatically. No rollout or manual step is needed; `kubectl rollout status` below only waits and reports progress.

![A deleted backend pod is replaced automatically](docs/self-healing.png)

**Scaling:** this is manual scaling with `kubectl scale`, from two to four backend pods. The scheduler spread them across both workers. Automatic scaling would need a HorizontalPodAutoscaler and Metrics Server.

![Four backend pods across two workers](docs/scaling.png)

## Limitations and next steps

- One control plane and one database replica, so either can cause downtime
- The EBS volume is tied to one worker, so PostgreSQL cannot move to the other
- HTTP only, with no user login
- The rewritten Terraform still needs a full test deployment
- Kubernetes 1.28 and Ubuntu 20.04 should be upgraded to supported versions
- For production: managed Kubernetes (EKS), a managed database with backups, TLS and monitoring
