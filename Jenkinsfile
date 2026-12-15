pipeline {
    agent {
        label 'rootless-docker'
    }

    options {
        skipDefaultCheckout(true)
    }

    environment {
        COMPOSE_PROJECT_NAME = 'student-management'
        AZURE_HOST = '52.141.4.143'
    }

    stages {

        stage('Checkout') {
            steps {
                git branch: 'main',
                    url: 'https://github.com/Sahan619/student-task-management-system.git'
            }
        }

        stage('Backend Test') {
            steps {
                sh '''
                    docker run --rm \
                    -v "$WORKSPACE/server:/app" \
                    -w /app node:22-alpine \
                    sh -c "npm ci && npm test"
                '''
            }
        }

        stage('Frontend Build') {
            steps {
                sh '''
                    docker run --rm \
                    -v "$WORKSPACE/client:/app" \
                    -w /app node:22-alpine \
                    sh -c "npm ci && npm run build"
                '''
            }
        }

        stage('Prepare Environment') {
            steps {
                withCredentials([
                    string(credentialsId: 'mysql-root-password', variable: 'MYSQL_ROOT_PASSWORD'),
                    string(credentialsId: 'jwt-secret', variable: 'JWT_SECRET')
                ]) {
                    sh '''
                        umask 077
                        printf 'MYSQL_ROOT_PASSWORD=%s\\nJWT_SECRET=%s\\n' \
                        "$MYSQL_ROOT_PASSWORD" "$JWT_SECRET" > .env
                    '''
                }
            }
        }

        stage('Docker Build') {
            steps {
                sh 'docker compose build'
            }
        }

        stage('Push Images to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKERHUB_USERNAME',
                        passwordVariable: 'DOCKERHUB_TOKEN'
                    )
                ]) {
                    sh '''
                        set +x
                        echo "$DOCKERHUB_TOKEN" | docker login \
                            -u "$DOCKERHUB_USERNAME" \
                            --password-stdin

                        docker compose push backend frontend
                        docker logout
                    '''
                }
            }
        }

        stage('Azure VM Deploy') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'azure-vm-ssh',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER'
                    ),
                    string(credentialsId: 'mysql-root-password', variable: 'MYSQL_ROOT_PASSWORD'),
                    string(credentialsId: 'jwt-secret', variable: 'JWT_SECRET')
                ]) {
                    sh '''
                        set +x

                        printf 'MYSQL_ROOT_PASSWORD=%s\\nJWT_SECRET=%s\\nCORS_ORIGIN=%s\\n' \
                            "$MYSQL_ROOT_PASSWORD" \
                            "$JWT_SECRET" \
                            "http://$AZURE_HOST:5174" |

                        ssh -i "$SSH_KEY" \
                            -o StrictHostKeyChecking=accept-new \
                            "$SSH_USER@$AZURE_HOST" \
                            'cd ~/student-task-management-system &&
                             umask 077 &&
                             cat > .env &&
                             docker compose pull &&
                             docker compose up -d --no-build &&
                             docker compose ps'
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'rm -f .env'
        }
    }
}
