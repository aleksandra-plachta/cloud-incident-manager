variable "project_name" {
  description = "Prefix for resource names and value of the Project tag"
  type        = string
  default     = "cloud-incident-manager"
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "allowed_cidr" {
  description = "Your public IP in CIDR form, for example 203.0.113.10/32"
  type        = string

  validation {
    condition     = can(cidrhost(var.allowed_cidr, 0)) && !endswith(var.allowed_cidr, "/0")
    error_message = "Use a valid CIDR block. Opening access to the whole internet (/0) is not allowed."
  }
}

variable "key_pair_name" {
  description = "Name of an existing EC2 key pair used for SSH"
  type        = string
}

variable "instance_type" {
  description = "Instance type for all nodes. kubeadm needs at least 2 vCPUs on the control plane."
  type        = string
  default     = "t2.medium"
}

variable "worker_count" {
  description = "Number of worker nodes"
  type        = number
  default     = 2

  validation {
    condition     = var.worker_count >= 1
    error_message = "At least one worker is needed, because it holds the database volume."
  }
}

variable "kubernetes_version" {
  description = "Kubernetes minor version to install"
  type        = string
  default     = "1.28"
}
